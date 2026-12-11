import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core.js';
import {newAtlas,suggestedPortrait,savePortrait,addResume,sourceIndex,validEvidence,normalizePortrait,normalizeDeepReview,normalizeResumeDraft,guidedDeepReview,completeSession,migrateAtlas,topicHistory,recommendTopic} from '../src/atlas.js';
import {atlasMessages} from '../src/atlas-ai.js';

function fixture(){const s=newAtlas();s.onboarding.picks={skills:['Python'],narrative:['宏观叙事'],interests:['科技'],'interest:科技':['光学']};savePortrait(s,suggestedPortrait(s));return s;}
function draft(s,n=1){const t=s.topics[0],previous=topicHistory(s,t.id).at(-1);return {id:`session-${n}`,topicId:t.id,topicLabel:t.label,areaId:t.module,areaName:'知识与技能',date:'2026-12-10',mode:'guided',attempt:n,previousSessionId:previous?.id||null,profileVersionId:s.personaVersions.at(-1).id,resumeVersionId:s.activeResumeId,messages:[{role:'assistant',content:'如何验证？'},{role:'user',content:'我先记录数据，再检查偏差。'}]};}

test('v1 migration preserves records, pending draft, materials and recognizable resumes',()=>{
  const old=initialState();old.materials=[{id:'old-resume',name:'resume.txt',text:'研究项目：测试',date:'2026-12-09'}];old.sessions=[{id:'old-session',areaId:'expertise',areaName:'知识',date:'2026-12-09',messages:[{role:'user',content:'原话'}],review:{reflection:'旧回顾'}}];old.draft={id:'draft',areaId:'experience',messages:[{role:'assistant',content:'继续？'}],answer:'未完'};
  const s=migrateAtlas(old);assert.equal(s.version,2);assert.equal(s.sessions[0].messages[0].content,'原话');assert.equal(s.sessions[0].review.reflection,'旧回顾');assert.equal(s.draft.answer,'未完');assert.deepEqual(s.materials,old.materials);assert.equal(s.resumes[0].id,'old-resume');assert.equal(s.activeResumeId,'old-resume');assert.equal(s.onboarding.complete,false);
});

test('roundtrip preserves long transcripts, drafts, historic choice evidence and all resume versions',()=>{
  const s=fixture();const r=addResume(s,{name:'初版',text:'研究项目：模拟'});s.draft=draft(s);s.draft.messages=Array.from({length:251},(_,i)=>({role:i%2?'user':'assistant',content:`第 ${i} 条原话`}));const session=completeSession(s,guidedDeepReview(s.draft,null));
  s.draft={...draft(s,2),answer:'没写完',messages:session.messages};const originalSnapshot=structuredClone(s.personaVersions[0]);s.onboarding.picks.narrative=['微观叙事'];savePortrait(s,suggestedPortrait(s));addResume(s,{name:'新版',text:'研究项目：测量',parentId:r.id});
  const restored=migrateAtlas(JSON.parse(JSON.stringify(s)));assert.equal(restored.sessions[0].messages.length,251);assert.equal(restored.draft.messages.length,251);assert.equal(restored.draft.answer,'没写完');assert.deepEqual(restored.resumes,s.resumes);assert.deepEqual(restored.personaVersions[0],originalSnapshot);assert.equal(restored.sessions[0].resumeVersionId,r.id);
});

test('portrait updates merge identical topics without changing identifiers or old snapshots',()=>{
  const s=fixture(),oldTopics=structuredClone(s.topics),snapshot=structuredClone(s.personaVersions[0]);savePortrait(s,suggestedPortrait(s));assert.equal(s.topics.length,oldTopics.length);assert.deepEqual(s.topics,oldTopics);assert.deepEqual(s.personaVersions[0],snapshot);assert.equal(s.personaVersions.length,2);
});

test('AI portrait rejects invented and assistant-authored evidence',()=>{
  const s=fixture();s.draft=draft(s);const session=completeSession(s,guidedDeepReview(s.draft,null));const sources=sourceIndex(s);
  assert.equal(validEvidence([{sourceId:`${session.id}:answer:0`,quote:'如何验证？'}],sources).length,0);
  const result=normalizePortrait({topics:[{module:'expertise',label:'虚构学历',evidence:[{sourceId:'choice:skills',quote:'博士'}]},{module:'expertise',label:'编程',evidence:[{sourceId:'choice:skills',quote:'Python'}]}]},s);
  assert.ok(!result.topics.some(t=>t.label==='虚构学历'));assert.ok(result.topics.some(t=>t.label==='编程'));assert.equal(new Set(result.topics.map(t=>t.module)).size,4);
});

test('comparison accepts only quotes from matching prior and current user turns',()=>{
  const s=fixture(),d=draft(s);const prev={messages:[{role:'user',content:'我只凭直觉判断。'},{role:'assistant',content:'你很厉害。'}]};
  const raw={comparison:{summary:'开始提供证据',changes:[{dimension:'证据',before:'我只凭直觉判断。',after:'我先记录数据，再检查偏差。',interpretation:'有了步骤'},{dimension:'假变化',before:'你很厉害。',after:'我先记录数据',interpretation:'提升'}]},dimensions:[{name:'依据',quote:'我先记录数据',observation:'使用数据'},{name:'虚构',quote:'准确率99%'}],resumableFacts:[{text:'编造',quote:'从没说过'}]};
  const r=normalizeDeepReview(raw,d,prev);assert.equal(r.comparison.changes.length,1);assert.equal(r.dimensions.length,1);assert.equal(r.resumableFacts.length,0);assert.equal(normalizeDeepReview(raw,d,null).comparison.changes.length,0);
});

test('resume drafts require original/confirmed evidence and cannot use job requirements as evidence',()=>{
  const s=fixture(),resume=addResume(s,{name:'简历',text:'硕士在读；我参与光学模型开发。'});s.memories=[{id:'confirmed',status:'confirmed',text:'我实现了数据拟合。',quote:'我实现了数据拟合。'},{id:'pending',status:'pending',text:'可能会设计芯片',quote:'可能会设计芯片'}];
  const result=normalizeResumeDraft({bullets:[{section:'教育',text:'硕士在读',evidence:[{sourceId:resume.id,quote:'硕士在读'}]},{text:'芯片专家',evidence:[{sourceId:'pending',quote:'可能会设计芯片'}]},{text:'编造需求',evidence:[{sourceId:'target',quote:'精通算法'}]}]},s);
  assert.equal(result.bullets.length,1);assert.equal(result.bullets[0].text,'硕士在读');assert.throws(()=>normalizeResumeDraft({bullets:[{text:'无依据'}]},s),/来源/);
  const context=JSON.parse(atlasMessages('resume',s,{target:'需要精通算法'})[1].content);assert.equal(context.confirmedFacts.length,1);assert.equal(context.resumeSource.id,resume.id);assert.equal(context.target,'需要精通算法');
});

test('model context truncation leaves stored transcripts intact and remains below relay size',()=>{
  const s=fixture();addResume(s,{name:'资料',text:'汉'.repeat(60000)});s.memories=Array.from({length:10},(_,i)=>({id:String(i),status:'confirmed',text:'汉'.repeat(1500),quote:'汉'.repeat(1500)}));const messages=Array.from({length:200},()=>({role:'user',content:'汉'.repeat(12000)}));const original=structuredClone(messages);
  const result=atlasMessages('review',s,{topic:s.topics[0],messages,previous:{messages,review:{reflection:'汉'.repeat(2500),nextQuestion:'汉'.repeat(1200)}}});assert.ok(Buffer.byteLength(JSON.stringify({provider:'deepseek',key:'x',body:{messages:result}}))<160000);assert.deepEqual(messages,original);
});

test('import rejects duplicate topic IDs and never restores API secrets',()=>{
  const s=fixture();s.key='secret';s.settings.key='secret';s.personaVersions[0].key='secret';const restored=migrateAtlas(s);assert.equal(restored.key,undefined);assert.equal(restored.settings.key,undefined);assert.equal(restored.personaVersions[0].key,undefined);assert.throws(()=>migrateAtlas({...s,topics:[s.topics[0],s.topics[0]]}),/重复/);
});

test('daily recommendation changes modules after practice and is stable before practice',()=>{
  const s=fixture(),first=recommendTopic(s,'2026-12-10');assert.equal(recommendTopic(s,'2026-12-10').id,first.id);
  s.sessions.push({id:'done',topicId:first.id,areaId:first.module,createdAt:'2026-12-10'});assert.notEqual(recommendTopic(s,'2026-12-10').module,first.module);
});

test('confirmed discoveries and personal introduction can ground refreshed portraits',()=>{
  const s=fixture();s.profile.bio='我偏好从实验出发';s.memories=[{id:'fact',status:'confirmed',text:'我负责模型验证',quote:'我负责模型验证'}];
  const p=normalizePortrait({topics:[{module:'experience',label:'我的模型验证',evidence:[{sourceId:'fact',quote:'我负责模型验证'}]}]},s);assert.ok(p.topics.some(t=>t.label==='我的模型验证'));
  const context=JSON.parse(atlasMessages('portrait',s)[1].content);assert.ok(context.sources.some(x=>x.id==='profile:bio'));assert.equal(context.confirmedFacts[0].id,'fact');
});

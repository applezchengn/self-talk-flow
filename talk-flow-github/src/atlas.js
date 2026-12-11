import {initialState,validateImport,clean,uid,today,safeReview} from './core.js';

export const ATLAS_KEY='echo-talk-flow-v2';
export const MODULES=[
  {id:'expertise',name:'知识与技能',en:'WHAT I KNOW',icon:'orbit',color:'violet',description:'把学过的，变成真正能讲清的。'},
  {id:'experience',name:'经历与项目',en:'WHAT I HAVE DONE',icon:'layers',color:'amber',description:'找到你的行动、选择与独特贡献。'},
  {id:'explore',name:'兴趣探索',en:'WHAT MOVES ME',icon:'spark',color:'mint',description:'从一点好奇，长出自己的见解。'},
  {id:'identity',name:'自我与表达',en:'HOW I THINK',icon:'fingerprint',color:'rose',description:'慢慢认出你的思考方式与声音。'}
];
export const INTERESTS={
  科技:['人工智能','光学与成像','航天与天文学','机器人','消费电子','生命科学'],
  理论:['物理学','数学','计算机科学','经济学','心理学','社会学'],
  哲学:['认识论','伦理学','存在主义','科学哲学','东方哲学'],
  书籍:['科普','文学','历史','人物传记','商业与管理'],
  绘画:['素描','水彩','数字绘画','插画','艺术史'],
  生活:['旅行','摄影','电影','音乐','运动','美食'],
  商业:['创业','产品设计','品牌与传播','商业模式','组织管理']
};
export const QUESTIONS_V2=[
  {key:'narrative',title:'给朋友讲一个复杂问题，你更习惯从哪里开始？',hint:'这是叙事偏好，没有高低之分。',options:['先铺开宏观图景','先抓住一个微观细节','先给出核心结论','先讲一段真实故事','根据对方的背景调整']},
  {key:'logic',title:'当你想弄明白一件事，最常走哪条路？',hint:'可以选不止一种，也可以以后再修改。',options:['拆开因果，一步步推理','放在一起，比较不同解释','从具体例子归纳规律','从基础原理向下推导','一边讨论，一边形成思路']},
  {key:'expression',title:'表达时，哪些描述让你觉得“这很像我”？',hint:'选当前的状态，不用选理想中的自己。',options:['脑子里很清楚，开口却会卡住','铺垫较多，容易绕远','专业术语多，外行不容易懂','谨慎，习惯保留不确定性','喜欢用类比或画面解释','简洁，喜欢直接给结论','喜欢被追问，越聊越清楚']},
  {key:'learning',title:'什么方式最容易让新知识留下来？',hint:'这些选择会影响之后怎样向你提问。',options:['画图与建立模型','自己动手做实验','阅读书籍或论文','讲给别人听','用一个项目把它用起来','反复练习与复盘']}
];
export const GOALS=['更了解自己','面试更有底气','优化我的简历','讲清专业内容','探索新的领域','形成自己的独特观点'];
export const EDUCATION=['本科在读','已获学士学位','硕士在读','已获硕士学位','博士在读','已获博士学位','职业与专业培训','自主学习','暂不选择'];
export const SKILLS=['研究与分析','数学与建模','编程与数据','实验与测量','设计与创作','写作与传播','产品与商业','组织与协作','教学与分享'];

export function newAtlas(){
  return {...initialState(),version:2,topics:[],resumes:[],personaVersions:[],onboarding:{complete:false,step:0,picks:{},details:{}},activeResumeId:null};
}
export function moduleInfo(id){return MODULES.find(m=>m.id===id)||MODULES[0];}
export function activeResume(state){return state.resumes.find(r=>r.id===state.activeResumeId)||state.resumes.at(-1)||null;}
export function topicHistory(state,id){return state.sessions.filter(s=>s.topicId===id).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));}
export function recommendTopic(state,date=today()){
  const topics=state.topics.filter(t=>!t.archived);if(!topics.length)return null;
  const seed=[...date].reduce((n,c)=>n*31+c.charCodeAt(0),0)>>>0;
  const groups=MODULES.map(m=>({id:m.id,topics:topics.filter(t=>t.module===m.id),count:state.sessions.filter(s=>s.areaId===m.id).length})).filter(g=>g.topics.length);
  const minimum=Math.min(...groups.map(g=>g.count)),candidates=groups.filter(g=>g.count===minimum),group=candidates[seed%candidates.length];
  const counts=group.topics.map(t=>({t,count:topicHistory(state,t.id).length})),least=Math.min(...counts.map(x=>x.count)),choices=counts.filter(x=>x.count===least);
  return choices[seed%choices.length].t;
}
export function sourceIndex(state){
  const result=[];
  if(state.profile.bio.trim())result.push({id:'profile:bio',label:'我的介绍',text:state.profile.bio});
  for(const r of state.resumes.filter(r=>r.kind==='uploaded'))result.push({id:r.id,label:r.name,text:r.text});
  for(const m of state.materials)result.push({id:m.id,label:m.name,text:m.text});
  for(const m of state.memories.filter(m=>m.status==='confirmed'))result.push({id:m.id,label:'本人确认的观点或经历',text:m.text+'\n'+m.quote});
  for(const [key,values] of Object.entries(state.onboarding.picks))if(values.length)result.push({id:`choice:${key}`,label:key,text:values.join('；')});
  for(const [key,value] of Object.entries(state.onboarding.details))if(value.trim())result.push({id:`detail:${key}`,label:key,text:value});
  for(const s of state.sessions)for(let i=0;i<s.messages.length;i++)if(s.messages[i].role==='user')result.push({id:`${s.id}:answer:${i}`,label:`${s.date} 的打磨原话`,text:s.messages[i].content});
  return result;
}
export function validEvidence(items,sources){
  return (Array.isArray(items)?items:[]).slice(0,8).map(x=>({sourceId:clean(x?.sourceId,180),quote:clean(x?.quote,1800)})).filter(x=>x.quote.trim().length>=2&&sources.some(s=>s.id===x.sourceId&&s.text.includes(x.quote)));
}
function topic(label,module,detail,evidence=[],origin='selected'){
  return {id:uid(),label:clean(label,90),module,detail:clean(detail,2500),evidence,origin,createdAt:new Date().toISOString(),archived:false};
}
export function suggestedPortrait(state){
  const p=state.onboarding.picks,d=state.onboarding.details;const topics=[];
  for(const v of p.skills||[])topics.push(topic(v,'expertise',d[`skills:${v}`]||'先聊一次真实应用，再一起确认掌握到什么程度。',[{sourceId:'choice:skills',quote:v}]));
  for(const v of p.education||[])if(v!=='暂不选择')topics.push(topic(v,'expertise',d.education||'讲讲这个阶段最有收获的一门课或一个知识体系。',[{sourceId:'choice:education',quote:v}]));
  for(const group of p.interests||[]){const children=p[`interest:${group}`]||[];for(const v of children.length?children:[group])topics.push(topic(v,'explore',d[`interest:${group}`]||`从你对${v}的第一印象开始。`,[{sourceId:children.length?`choice:interest:${group}`:'choice:interests',quote:v}]));}
  for(const q of QUESTIONS_V2)for(const v of p[q.key]||[])topics.push(topic(v,'identity',`你在认识自己时选择了「${v}」。用具体情境探索它，而不是把它当成固定标签。`,[{sourceId:`choice:${q.key}`,quote:v}]));
  const resume=activeResume(state);
  if(resume?.text){
    const lines=resume.text.split(/\n/).map(x=>x.trim()).filter(Boolean);
    const candidates=lines.filter(x=>/项目|研究|实习|工作经历|获奖|竞赛|project|research|internship|award/i.test(x)&&x.length>5&&x.length<180).slice(0,8);
    for(const line of candidates)topics.push(topic(line.slice(0,65),'experience','来自简历的线索。进入打磨后，澄清你的角色、行动、结果与证据。',[{sourceId:resume.id,quote:line}],'resume'));
    if(!candidates.length)topics.push(topic('我最想被看见的一段经历','experience','从这版简历里选出最有代表性的一段经历，把它讲完整。',[{sourceId:resume.id,quote:resume.text.slice(0,200)}],'resume'));
  }
  for(const m of MODULES)if(!topics.some(t=>t.module===m.id))topics.push(topic({expertise:'我真正掌握的一项能力',experience:'让我发生改变的一次经历',explore:'最近让我好奇的问题',identity:'我想怎样被别人认识'}[m.id],m.id,'这是一个探索入口，不是对你的能力判断。',[],'prompt'));
  const narrative=p.narrative?.[0];const interests=(p.interests||[]).join('、');
  return {summary:`${interests?`你的好奇心目前落在${interests}。`:''}${narrative?`讲述复杂问题时，你倾向于「${narrative}」。`:''}这些是你主动选择的线索。接下来用真实对话，验证、补充，也允许改变它们。`,observations:QUESTIONS_V2.flatMap(q=>(p[q.key]||[]).slice(0,2).map(v=>({text:`你自述：${v}`,evidence:[{sourceId:`choice:${q.key}`,quote:v}]}))),topics,questions:['你有哪些能力已经做到了，却还不太会向别人证明？','哪些看法来自亲身验证，哪些仍然只是你的直觉？'],mode:'guided'};
}
export function normalizePortrait(raw,state){
  const sources=sourceIndex(state),fallback=suggestedPortrait(state);
  const topics=(Array.isArray(raw?.topics)?raw.topics:[]).slice(0,50).map(t=>({...topic(t.label,MODULES.some(m=>m.id===t.module)?t.module:'explore',t.detail,validEvidence(t.evidence,sources),'ai'),suggested:true})).filter(t=>t.label&&t.evidence.length);
  for(const m of MODULES)if(!topics.some(t=>t.module===m.id))topics.push(...fallback.topics.filter(t=>t.module===m.id));
  return {summary:clean(raw?.summary,2500)||fallback.summary,observations:(Array.isArray(raw?.observations)?raw.observations:[]).slice(0,10).map(x=>({text:clean(x?.text,1200),evidence:validEvidence(x?.evidence,sources)})).filter(x=>x.text&&x.evidence.length),topics,questions:(Array.isArray(raw?.questions)?raw.questions:[]).filter(x=>typeof x==='string').slice(0,5).map(x=>clean(x,500)),mode:'ai'};
}
export function savePortrait(state,portrait){
  const snapshot={id:uid(),date:today(),createdAt:new Date().toISOString(),resumeId:state.activeResumeId,summary:portrait.summary,observations:structuredClone(portrait.observations),questions:structuredClone(portrait.questions),mode:portrait.mode,picks:structuredClone(state.onboarding.picks),details:structuredClone(state.onboarding.details)};
  state.personaVersions.push(snapshot);
  for(const t of portrait.topics){const existing=state.topics.find(x=>x.module===t.module&&x.label.trim().toLowerCase()===t.label.trim().toLowerCase());if(existing){for(const ev of t.evidence)if(!existing.evidence.some(x=>x.sourceId===ev.sourceId&&x.quote===ev.quote))existing.evidence.push(ev);}else state.topics.push({...t,personaVersionId:snapshot.id});}
  state.onboarding.complete=true;state.onboarding.step=0;return snapshot;
}
export function addResume(state,{name,text,kind='uploaded',parentId=null,basis=[],target='',gaps=[]}){
  if(state.resumes.length>=100)throw new Error('已保存 100 份简历，请先导出备份；已有版本不会被覆盖。');
  if(!text?.trim())throw new Error('先添加简历内容。');
  const resume={id:uid(),name:clean(name,200)||'我的简历',text:clean(text,60000),date:today(),createdAt:new Date().toISOString(),kind,parentId,basis:structuredClone(basis),target:clean(target,3000),gaps:structuredClone(gaps),version:state.resumes.length+1};
  state.resumes.push(resume);if(kind==='uploaded')state.activeResumeId=resume.id;return resume;
}
export function guidedTopicQuestion(t,count=0){
  const banks={
    expertise:[`谈到「${t.label}」，你能从最基础的原理开始，向一个外行说明它解决了什么问题吗？`,`你说你懂「${t.label}」。如果条件改变了，哪些结论还成立？请举一个具体反例。`,`请用一个真实任务证明你怎样应用「${t.label}」，而不只是列出这个词。`],
    experience:[`聊聊「${t.label}」。当时的目标是什么，你个人承担了哪部分？`,`在「${t.label}」里，最难的一次取舍是什么？你为什么没有选另一个方案？`,`如果面试官问这项成果究竟有多少是你的贡献，你会怎样用证据回答？`],
    explore:[`关于「${t.label}」，你现在最想提出的一个判断是什么？它从哪里来？`,`在「${t.label}」这个话题里，最有力量的反对意见是什么？你会怎样回应？`,`如果只能深入验证一个问题，你会选什么？如何区分事实和猜测？`],
    identity:[`你选择了「${t.label}」。能讲一个最近发生的具体场景，让我理解这在你身上是什么样的吗？`,`你在什么情况下会表现出相反的一面？这个标签有哪些边界？`,`当别人误解你时，你最希望澄清什么？试着用一句话，再用一个例子表达。`]
  };return banks[t.module][count%3];
}
export function guidedDeepFollowup(t,messages){
  const n=messages.filter(m=>m.role==='user').length;const last=messages.filter(m=>m.role==='user').at(-1)?.content||'';
  if(last.length<60&&n===1)return '先把这句话落到一个真实片段上：具体发生了什么？你观察到了什么，又做了什么？';
  const qs=['你刚才哪些说法是有直接证据的，哪些还是解释或假设？请分别指出来。','如果有一个人不同意你的结论，他最可能抓住哪里？你会怎样回应？','能把这个观点拆成“前提 → 推理 → 结论”吗？哪一步最需要补充依据？','如果换一种条件或换一个听众，你刚才的说法需要怎样调整？','现在试着用 30 秒重述：只保留结论、一个证据，以及一个边界。','回看你最初的回答，你改变或补充了什么？还有哪一点你不确定？'];
  return qs[(n-1)%qs.length];
}
export function guidedDeepReview(draft,previous){
  const answers=draft.messages.filter(m=>m.role==='user').map(m=>m.content);const last=answers.at(-1)||'';
  return {...safeReview({},draft.messages),headline:`「${draft.topicLabel}」的第 ${draft.attempt} 次打磨`,reflection:'这次对话的原话已保存。当前为引导模式，以下是自检任务，不是模型对能力或人格的判断。',rewrite:'先写结论；补一条可核对的事实；说明你的行动与理由；最后交代适用边界。',nextQuestion:'选出你这次还缺乏证据的一个判断，下次带着例子回来验证。',strengths:[],blindspots:[],checklist:['我是否直接回答了问题？','证据是否足以支撑我的结论？','我能指出自己的不确定性与适用边界吗？'],memories:last?[{text:last.slice(0,500),quote:last.slice(0,500)}]:[],comparison:{status:previous?'self-review':'baseline',summary:previous?'已并排保留上次和本次原话，请先自己比较。引导模式不推断能力提升。':'这是这个话题的第一次打磨，将作为后续比较的起点。',changes:[]},dimensions:[],nextSteps:['补充一个真实例子','试一次 30 秒复述'],resumableFacts:[]};
}
export function normalizeDeepReview(raw,draft,previous){
  const review=safeReview(raw,draft.messages);const current=draft.messages.filter(m=>m.role==='user').map(m=>m.content).join('\n');const before=previous?.messages.filter(m=>m.role==='user').map(m=>m.content).join('\n')||'';
  const changes=(Array.isArray(raw?.comparison?.changes)?raw.comparison.changes:[]).slice(0,4).map(x=>({dimension:clean(x.dimension,80),before:clean(x.before,1800),after:clean(x.after,1800),interpretation:clean(x.interpretation,1400)})).filter(x=>previous&&x.before&&x.after&&before.includes(x.before)&&current.includes(x.after));
  const dimensions=(Array.isArray(raw?.dimensions)?raw.dimensions:[]).slice(0,4).map(x=>({name:clean(x.name,80),observation:clean(x.observation,1400),quote:clean(x.quote,1800),next:clean(x.next,800)})).filter(x=>x.quote&&current.includes(x.quote));
  return {...review,comparison:{status:previous?'compared':'baseline',summary:previous?(changes.length?clean(raw?.comparison?.summary,2000):'没有足够的可核对原话来判断变化，请结合两次完整记录查看。'):'这是这个话题的第一次打磨，暂时没有同主题历史可以比较。',changes},dimensions,nextSteps:(Array.isArray(raw?.nextSteps)?raw.nextSteps:[]).filter(x=>typeof x==='string').slice(0,4).map(x=>clean(x,700)),resumableFacts:(Array.isArray(raw?.resumableFacts)?raw.resumableFacts:[]).slice(0,5).map(x=>({text:clean(x.text,1500),quote:clean(x.quote,1500)})).filter(x=>x.text&&x.quote&&current.includes(x.quote))};
}
export function completeSession(state,review){
  const d=state.draft;if(!d||!d.messages.some(m=>m.role==='user'))throw new Error('至少留下一个回答，才能生成打磨记录。');
  const session={...structuredClone(d),date:today(),createdAt:new Date().toISOString(),review:structuredClone(review)};delete session.answer;delete session.needsFollowup;
  if(!state.sessions.some(s=>s.id===session.id))state.sessions.push(session);
  for(const item of review.memories||[])state.memories.push({id:uid(),sessionId:session.id,topicId:d.topicId,areaId:d.areaId,text:item.text,quote:item.quote,status:'pending',date:today()});
  state.draft=null;return session;
}
export function resumeContext(state){
  const resume=activeResume(state);const source=resume?.kind==='uploaded'?resume:state.resumes.filter(r=>r.kind==='uploaded').at(-1);
  const facts=state.memories.filter(m=>m.status==='confirmed').map(m=>({id:m.id,text:m.text,quote:m.quote,sessionId:m.sessionId}));
  return {source,facts};
}
export function normalizeResumeDraft(raw,state){
  const {source,facts}=resumeContext(state);const sources=[...(source?[{id:source.id,text:source.text}]:[]),...facts.map(f=>({id:f.id,text:f.text+'\n'+f.quote}))];
  const bullets=(Array.isArray(raw?.bullets)?raw.bullets:[]).slice(0,16).map(b=>({section:clean(b.section,80)||'经历与能力',text:clean(b.text,1800),evidence:validEvidence(b.evidence,sources)})).filter(b=>b.text&&b.evidence.length);
  const gaps=(Array.isArray(raw?.gaps)?raw.gaps:[]).filter(x=>typeof x==='string').slice(0,12).map(x=>clean(x,800));
  if(!bullets.length)throw new Error('模型未返回有来源依据的简历条目。请补充真实经历，或重新生成。');
  return {summary:clean(raw.summary,2000),bullets,gaps};
}
export function resumeDraftText(state,draft,target){
  const groups=[...new Set(draft.bullets.map(b=>b.section))];return [`# ${state.profile.name||'我的简历'}`,target?`目标：${target}`:'','> AI 优化草稿：请核对事实、时间和数字后使用。','',...groups.flatMap(g=>[`## ${g}`,...draft.bullets.filter(b=>b.section===g).map(b=>`- ${b.text}`),'']),...(draft.gaps.length?['## 待补充（不要作为已取得成果）',...draft.gaps.map(g=>`- ${g}`)]:[])].join('\n');
}
function restoreMessages(messages){
  if(!Array.isArray(messages))throw new Error('对话记录格式错误。');
  // Stored transcripts are never shortened to the model context window.
  return messages.filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string').map(m=>({role:m.role,content:clean(m.content,12000)}));
}
function restorePicks(input){
  const result={};
  for(const [key,value] of Object.entries(input||{})){
    if(['__proto__','constructor','prototype'].includes(key)||!Array.isArray(value))continue;
    result[clean(key,100)]=value.filter(x=>typeof x==='string').map(x=>clean(x,150));
  }
  return result;
}
function restoreDetails(input){
  const result={};for(const [key,value] of Object.entries(input||{}))if(typeof value==='string'&&!['__proto__','constructor','prototype'].includes(key))result[clean(key,100)]=clean(value,3000);return result;
}
function restoreEvidence(input){return (Array.isArray(input)?input:[]).filter(Boolean).map(x=>({sourceId:clean(x.sourceId,180),quote:clean(x.quote,1800)}));}
function restoreList(input,limit=5,size=800){return (Array.isArray(input)?input:[]).filter(x=>typeof x==='string').slice(0,limit).map(x=>clean(x,size));}
export function migrateAtlas(raw){
  if(!raw)return newAtlas();
  if(raw.version===1){
    const legacy=validateImport(raw),out={...newAtlas(),...legacy,version:2};
    out.areas=MODULES.map(m=>({id:m.id,name:m.name,color:m.color,icon:m.icon,kind:m.id==='explore'?'探索领域':'熟悉领域'}));
    out.topics=legacy.areas.map(a=>topic(a.name,MODULES.some(m=>m.id===a.id)?a.id:'explore',a.subtitle,[],'legacy'));
    for(const [i,s] of out.sessions.entries()){
      const a=legacy.areas.find(a=>a.id===s.areaId);
      s.messages=restoreMessages(raw.sessions[i].messages);
      s.topicId=out.topics.find(t=>t.label===a?.name)?.id||out.topics[0].id;s.topicLabel=a?.name||s.areaName;
      const previous=out.sessions.slice(0,i).filter(x=>x.topicId===s.topicId);s.attempt=previous.length+1;s.previousSessionId=previous.at(-1)?.id||null;
      s.review={...safeReview(raw.sessions[i].review,s.messages),comparison:{status:'baseline',summary:'来自第一版的历史记录。',changes:[]},dimensions:[],nextSteps:[],resumableFacts:[]};
    }
    if(out.draft){
      out.draft.messages=restoreMessages(raw.draft.messages);
      out.draft.topicId=out.topics.find(t=>t.label===legacy.areas.find(a=>a.id===out.draft.areaId)?.name)?.id||out.topics[0].id;
      out.draft.topicLabel=out.topics.find(t=>t.id===out.draft.topicId).label;
      out.draft.attempt=topicHistory(out,out.draft.topicId).length+1;out.draft.previousSessionId=topicHistory(out,out.draft.topicId).at(-1)?.id||null;
    }
    for(const m of legacy.materials)if(/简历|resume|\bcv\b/i.test(m.name))out.resumes.push({...m,kind:'uploaded',version:out.resumes.length+1,parentId:null,basis:[],target:'',gaps:[],createdAt:m.date});
    out.activeResumeId=out.resumes.at(-1)?.id||null;out.onboarding.complete=false;return out;
  }
  if(raw.version!==2||!Array.isArray(raw.topics)||!Array.isArray(raw.sessions)||!Array.isArray(raw.resumes))throw new Error('不支持的备份格式。请使用回响版本 1 或 2 的 JSON 备份。');
  if(raw.resumes.length>100)throw new Error('备份简历数超过当前版本限制。');
  const base=validateImport({...raw,version:1,areas:raw.areas?.length?raw.areas:initialState().areas});
  const state={...newAtlas(),...base,version:2};
  state.onboarding={complete:!!raw.onboarding?.complete,step:Math.max(0,Math.min(4,Number(raw.onboarding?.step)||0)),picks:restorePicks(raw.onboarding?.picks),details:restoreDetails(raw.onboarding?.details)};
  state.resumes=raw.resumes.map((r,i)=>({
    id:clean(r.id,100)||uid(),name:clean(r.name,200),text:clean(r.text,60000),date:clean(r.date,30),createdAt:clean(r.createdAt,50),
    kind:r.kind==='uploaded'?'uploaded':'generated',parentId:clean(r.parentId,100)||null,version:i+1,target:clean(r.target,3000),
    basis:(Array.isArray(r.basis)?r.basis:[]).slice(0,30).filter(Boolean).map(b=>({section:clean(b.section,80),text:clean(b.text,1800),evidence:restoreEvidence(b.evidence)})),
    gaps:restoreList(r.gaps,12)
  }));
  state.activeResumeId=state.resumes.some(r=>r.id===raw.activeResumeId)?raw.activeResumeId:state.resumes.filter(r=>r.kind==='uploaded').at(-1)?.id||null;
  state.topics=raw.topics.map(t=>({
    id:clean(t.id,100)||uid(),label:clean(t.label,90)||'未命名话题',module:MODULES.some(m=>m.id===t.module)?t.module:'explore',detail:clean(t.detail,2500),
    origin:clean(t.origin,40),createdAt:clean(t.createdAt,50),archived:!!t.archived,personaVersionId:clean(t.personaVersionId,100)||null,evidence:restoreEvidence(t.evidence)
  }));
  if(new Set(state.topics.map(t=>t.id)).size!==state.topics.length)throw new Error('备份中包含重复话题 ID。');
  state.sessions=base.sessions.map((s,i)=>{
    const old=raw.sessions[i],messages=restoreMessages(old.messages);
    return {...s,messages,topicId:clean(old.topicId,100)||null,topicLabel:clean(old.topicLabel,100)||s.areaName,attempt:Number(old.attempt)||1,
      previousSessionId:clean(old.previousSessionId,100)||null,profileVersionId:clean(old.profileVersionId,100)||null,resumeVersionId:clean(old.resumeVersionId,100)||null,
      review:{...safeReview(old.review,messages),
        comparison:{status:clean(old.review?.comparison?.status,40),summary:clean(old.review?.comparison?.summary,2000),changes:(Array.isArray(old.review?.comparison?.changes)?old.review.comparison.changes:[]).slice(0,4).filter(Boolean).map(x=>({dimension:clean(x.dimension,80),before:clean(x.before,1800),after:clean(x.after,1800),interpretation:clean(x.interpretation,1400)}))},
        dimensions:(Array.isArray(old.review?.dimensions)?old.review.dimensions:[]).slice(0,4).filter(Boolean).map(x=>({name:clean(x.name,80),observation:clean(x.observation,1400),quote:clean(x.quote,1800),next:clean(x.next,800)})),
        nextSteps:restoreList(old.review?.nextSteps,5,700),resumableFacts:(Array.isArray(old.review?.resumableFacts)?old.review.resumableFacts:[]).slice(0,5).filter(Boolean).map(x=>({text:clean(x.text,1500),quote:clean(x.quote,1500)}))}
    };
  });
  state.memories=base.memories.map(m=>({...m,topicId:clean(raw.memories.find(x=>x?.id===m.id)?.topicId,100)||null}));
  // A historical observation's evidence belongs to its historical choices,
  // so do not revalidate it against today's potentially different choices.
  state.personaVersions=(Array.isArray(raw.personaVersions)?raw.personaVersions:[]).filter(Boolean).map(v=>({
    id:clean(v.id,100)||uid(),date:clean(v.date,30),createdAt:clean(v.createdAt,50),resumeId:clean(v.resumeId,100)||null,
    summary:clean(v.summary,2500),mode:v.mode==='ai'?'ai':'guided',picks:restorePicks(v.picks),details:restoreDetails(v.details),
    observations:(Array.isArray(v.observations)?v.observations:[]).slice(0,15).filter(Boolean).map(x=>({text:clean(x.text,1200),evidence:restoreEvidence(x.evidence)})),
    questions:restoreList(v.questions,5,500)
  }));
  const d=raw.draft;
  if(d&&state.topics.some(t=>t.id===d.topicId)&&Array.isArray(d.messages))state.draft={
    id:clean(d.id,100)||uid(),topicId:d.topicId,topicLabel:clean(d.topicLabel,100),areaId:state.topics.find(t=>t.id===d.topicId).module,areaName:clean(d.areaName,80),
    date:clean(d.date,30),attempt:Number(d.attempt)||1,mode:d.mode==='ai'?'ai':'guided',messages:restoreMessages(d.messages),answer:clean(d.answer,12000),needsFollowup:!!d.needsFollowup,
    previousSessionId:clean(d.previousSessionId,100)||null,profileVersionId:clean(d.profileVersionId,100)||null,resumeVersionId:clean(d.resumeVersionId,100)||null
  };else state.draft=null;
  return state;
}

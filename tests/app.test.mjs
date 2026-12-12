import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

// View sinks exercise real application transitions. They do not replace browser QA.
async function application(initialStorage=new Map(),fetchImpl=undefined){
  const source=(await Promise.all(['core','ai','vault','files','atlas','atlas-ai','app'].map(n=>readFile(new URL(`../src/${n}.js`,import.meta.url),'utf8')))).map(s=>s.replace(/^import .*?;\r?\n/gm,'').replace(/^export /gm,'')).join('\n');
  const nodes=new Map(['app','modal-root','toast'].map(k=>[k,{innerHTML:'',textContent:'',className:''}]));const storage=initialStorage,events=new Map();
  const document={getElementById:id=>nodes.get(id)||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(type,cb){events.set(type,[...(events.get(type)||[]),cb]);},body:{classList:{add(){},remove(){}}}};
  const context=vm.createContext({document,window:{addEventListener(){},scrollTo(){},scrollY:0},location:{protocol:'file:',hostname:'',origin:'null'},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},fetch:fetchImpl,console,crypto:webcrypto,structuredClone,AbortController,AbortSignal,setTimeout,clearTimeout,requestAnimationFrame:fn=>fn(),Blob,TextEncoder,TextDecoder,Uint8Array,DataView,URL,FormData});
  vm.runInContext(source,context);
  const run=code=>vm.runInContext(code,context);
  const click=async(action,id)=>{const target={dataset:{action,id},classList:{contains:()=>false},closest(selector){return selector==='[data-action]'?this:null;}};for(const cb of events.get('click')||[])await cb({target,preventDefault(){}});};
  const finishOnboarding=()=>run("state.onboarding.picks={skills:['Python'],interests:['科技'],'interest:科技':['光学与成像'],narrative:['先看全局，再看细节']};savePortrait(state,suggestedPortrait(state));persist();nav('home');");
  const answer=text=>run(`submitAnswer({preventDefault(){},target:{elements:{answer:{value:${JSON.stringify(text)}}}}})`);
  return {context,nodes,storage,run,click,answer,finishOnboarding,data:()=>JSON.parse(run('JSON.stringify(state)'))};
}

test('choice onboarding and all empty/populated pages render without runtime errors',async()=>{
  const a=await application();assert.match(a.nodes.get('app').innerHTML,/先给我一点/);
  for(let i=0;i<5;i++){a.run(`state.onboarding.step=${i};render();`);assert.ok(!a.nodes.get('app').innerHTML.includes('[object Object]'));}
  a.finishOnboarding();
  for(const page of ['home','module','topic','growth','archive','resume','settings']){a.run(`selectedModule='expertise';selectedTopic=state.topics[0].id;nav('${page}')`);assert.match(a.nodes.get('app').innerHTML,/main-content/);assert.ok(!a.nodes.get('app').innerHTML.includes('[object Object]'));}
});

test('deep conversation continues beyond three turns, ends explicitly and compares same topic',async()=>{
  const a=await application();a.finishOnboarding();await a.run('startTopic(state.topics[0].id)');
  for(let i=0;i<6;i++)await a.answer(`第 ${i+1} 次回答：我用真实测量验证模型，先记录不确定性，再讨论适用条件。`);
  assert.equal(a.data().sessions.length,0);assert.equal(a.data().draft.messages.length,13);
  await a.run('finishChat()');const first=a.data().sessions[0];assert.equal(a.data().draft,null);assert.equal(first.messages.length,13);assert.equal(first.review.comparison.status,'baseline');assert.equal(a.data().memories[0].status,'pending');
  await a.run('startTopic(state.topics[0].id)');await a.answer('这次我补充了误差来源，并区分了直接观测与解释。');await a.run('finishChat()');
  const second=a.data().sessions[1];assert.equal(second.attempt,2);assert.equal(second.previousSessionId,first.id);assert.equal(second.review.comparison.status,'self-review');
  const reload=await application(a.storage);assert.deepEqual(reload.data().sessions,a.data().sessions);assert.equal(reload.data().draft,null);
  assert.ok(a.storage.has('echo-talk-flow-v2'));
});

test('pause and reload retain unsent answer and all conversation turns',async()=>{
  const a=await application();a.finishOnboarding();await a.run('startTopic(state.topics[0].id)');await a.answer('先留下这个想法。');a.run("state.draft.answer='还没说完';persist();nav('home');");
  const b=await application(a.storage);assert.equal(b.data().draft.answer,'还没说完');assert.equal(b.data().draft.messages.length,3);
  await b.click('resume-chat');assert.match(b.nodes.get('app').innerHTML,/还没说完/);
  await b.run('finishChat()');assert.match(b.nodes.get('modal-root').innerHTML,/还有一段没发出的想法/);
  await b.click('include-draft-finish');assert.equal(b.data().sessions[0].messages.at(-1).content,'还没说完');
});

test('retry after a failed AI summary retries review; explicit guided fallback preserves transcript',async()=>{
  let calls=0;const a=await application(new Map(),async()=>{calls++;throw new Error('offline');});a.finishOnboarding();await a.run('startTopic(state.topics[0].id)');await a.answer('我的实验目前只在一个条件下验证过。');a.run("state.draft.mode='ai';apiKey='test-only';");
  await a.run('finishChat()');const before=a.data().draft.messages;
  assert.equal(a.run('failedChatAction'),'review');await a.click('retry-chat');assert.equal(calls,2);assert.deepEqual(a.data().draft.messages,before);
  await a.click('guided-chat');assert.equal(a.data().sessions.length,1);assert.deepEqual(a.data().sessions[0].messages,before);assert.equal(a.data().sessions[0].mode,'guided');
});

test('new resumes and portraits preserve old history; unsafe text is escaped',async()=>{
  const a=await application();a.finishOnboarding();a.run("state.profile.name='<img src=x onerror=alert(1)>';addResume(state,{name:'第一版',text:'项目：我负责建模'});savePortrait(state,suggestedPortrait(state));");
  await a.run('startTopic(state.topics[0].id)');await a.answer('我亲自写了模型。');await a.run('finishChat()');const session=a.data().sessions[0],v=a.data().personaVersions[1];
  a.run("addResume(state,{name:'新版',text:'项目：新增实验验证'});state.onboarding.picks.narrative=['从细节开始'];savePortrait(state,suggestedPortrait(state));nav('home');");
  assert.deepEqual(a.data().sessions[0],session);assert.deepEqual(a.data().personaVersions[1],v);assert.equal(a.data().resumes.length,2);
  assert.match(a.nodes.get('app').innerHTML,/&lt;img/);assert.ok(!a.nodes.get('app').innerHTML.includes('<img src=x'));
  a.run("state.memories.push({id:'m',text:'<script>bad()</script>',quote:'<svg onload=bad()>',areaId:'experience',date:'2026-12-10',status:'pending'});nav('archive');");assert.match(a.nodes.get('app').innerHTML,/&lt;script&gt;/);
});

test('the first unsent answer can be included when ending a conversation',async()=>{
  const a=await application();a.finishOnboarding();await a.run('startTopic(state.topics[0].id)');a.run("state.draft.answer='这是我的第一段回答。';persist();");await a.run('finishChat()');assert.match(a.nodes.get('modal-root').innerHTML,/还有一段没发出的想法/);await a.click('include-draft-finish');assert.equal(a.data().sessions.length,1);assert.equal(a.data().sessions[0].messages.at(-1).content,'这是我的第一段回答。');
});

test('portrait failure preserves onboarding; a later successful retry opens a real AI preview',async()=>{
  let fail=true,calls=0;const bodies=[];
  const a=await application(new Map(),async(url,opt)=>{calls++;bodies.push(JSON.parse(opt.body));return {ok:true,json:async()=>({choices:[{finish_reason:fail?'length':'stop',message:{content:fail?'{"summary":"cut':JSON.stringify({summary:'你选择了 Python。',topics:[{module:'expertise',label:'Python',evidence:[{sourceId:'choice:skills',quote:'Python'}]}]})}}]})};});
  a.run("state.onboarding.picks={skills:['Python']};state.settings.model='deepseek-chat';connected=true;apiKey='test-only';persist();");
  const before=a.data();await a.run('buildPortrait()');assert.equal(calls,2);assert.deepEqual(a.data(),before);assert.equal(a.run('pendingPortrait'),null);assert.match(a.run('error'),/长度上限/);
  fail=false;await a.run('buildPortrait()');assert.equal(calls,3);assert.match(a.nodes.get('modal-root').innerHTML,/AI 画像候选/);assert.equal(bodies[0].model,'deepseek-flash');assert.equal(bodies[0].response_format.type,'json_object');
  await a.click('accept-portrait');assert.equal(a.data().personaVersions.at(-1).mode,'ai');assert.equal(a.data().onboarding.complete,true);
});

test('deleting a confirmed memory removes the AI fact across reload but preserves the original session',async()=>{
  const a=await application();a.finishOnboarding();await a.run('startTopic(state.topics[0].id)');await a.answer('我验证了这个项目。');await a.run('finishChat()');
  const id=a.data().memories[0].id,original=a.data().sessions;
  await a.click('confirm-memory',id);a.run("nav('archive')");
  assert.equal(a.run("JSON.parse(atlasMessages('portrait',state)[1].content).confirmedFacts.length"),1);
  await a.click('filter-memory','confirmed');await a.click('delete-memory',id);await a.click('close-modal');
  assert.equal(a.data().memories.length,1);
  await a.click('delete-memory',id);await a.click('remove-memory',id);
  const b=await application(a.storage);
  assert.equal(b.data().memories.length,0);assert.deepEqual(b.data().sessions,original);
  assert.equal(b.run("JSON.parse(atlasMessages('portrait',state)[1].content).confirmedFacts.length"),0);
  assert.equal(b.run('resumeContext(state).facts.length'),0);
});

test('archive filters, full text, and pending deletion target only the selected entry',async()=>{
  const a=await application();a.finishOnboarding();
  a.run(`state.memories=[{id:'c',text:'第一条',quote:'已确认原文',areaId:'identity',status:'confirmed'},{id:'p',text:'第二条',quote:'<b>待审核</b>',areaId:'identity',status:'pending'}];nav('archive')`);
  await a.click('filter-memory','pending');assert.doesNotMatch(a.nodes.get('app').innerHTML,/第一条/);
  await a.click('read-memory','p');assert.match(a.nodes.get('modal-root').innerHTML,/&lt;b&gt;待审核/);
  await a.click('delete-memory','p');await a.click('remove-memory','p');assert.deepEqual(a.data().memories.map(m=>m.id),['c']);
});

test('device connection restores on boot without a network call and can be forgotten independently of the profile',async()=>{
  const a=await application();a.finishOnboarding();const snapshot=a.data();
  await a.run(`readDeviceConnection=async()=>({key:'only-synthetic',provider:'deepseek',model:'deepseek-flash',thinking:true,direct:true});restoreConnection()`);
  assert.equal(a.run("connection().thinking && connected && remembered"),true);
  a.run('persist();apiModal()');assert.doesNotMatch(a.nodes.get('modal-root').innerHTML,/only-synthetic/);
  assert.ok(!JSON.stringify([...a.storage.values()]).includes('only-synthetic'));
  await a.click('disconnect');assert.equal(a.run('apiKey'), '');assert.equal(a.run('connected'),false);
  assert.deepEqual(a.data(),snapshot);
});

test('encrypted settings are bound to the provider and transport and never contain a plaintext API key',async()=>{
  const a=await application();
  await a.run(`var fixtureVault;sealConnection({key:'synthetic-only',model:'test',provider:'deepseek',direct:true,thinking:true}).then(x=>fixtureVault=x)`);
  assert.equal(a.run('fixtureVault.aes.extractable'),false);
  assert.ok(!a.run('JSON.stringify(fixtureVault)').includes('synthetic-only'));
  assert.equal((await a.run('unsealConnection(fixtureVault)')).key,'synthetic-only');
  await assert.rejects(a.run("unsealConnection({...fixtureVault,provider:'openai'})"));
  await assert.rejects(a.run("unsealConnection({...fixtureVault,direct:false})"));
});

test('Star links open the public project without submitting practice data',async()=>{
  const a=await application();
  const check=(count)=>{
    const links=a.nodes.get('app').innerHTML.match(/<a class="repo-star" [^>]+>/g)||[];
    assert.equal(links.length,count);
    for(const link of links){
      assert.ok(link.includes('href="https://github.com/applezchengn/self-talk-flow"'));
      assert.ok(link.includes('target="_blank" rel="noopener noreferrer"'));
      assert.match(link,/aria-label="[^"]*GitHub[^"]*Star/);
    }
  };
  check(1);
  a.finishOnboarding();
  check(1);
  await a.run('startTopic(state.topics[0].id)');
  await a.answer('我用一个具体的例子说明原因。');
  check(1);
  await a.run('finishChat()');
  check(2);
});

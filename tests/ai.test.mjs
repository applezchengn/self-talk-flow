import test from 'node:test';
import assert from 'node:assert/strict';
import {parseModelJSON,parseModelCompletion,requestModelJSON} from '../src/ai.js';
import {callAtlasAI} from '../src/atlas-ai.js';
import {newAtlas} from '../src/atlas.js';
import {handleAPI} from '../server/handler.js';

const connection={provider:'deepseek',model:'deepseek-chat',key:'test-only',direct:true};
const messages=[{role:'system',content:'Return JSON {"question":"..."}'},{role:'user',content:'synthetic input'}];
const completion=(content,finish_reason='stop',extra={})=>({choices:[{finish_reason,message:{content,...extra}}]});
const reply=data=>new Response(JSON.stringify(data),{status:200});

test('JSON extraction handles fences, prose, quoted braces, escapes and text blocks',()=>{
  const json=JSON.stringify({question:'边界 } 和 "引号"，还有 {例子}'});
  assert.deepEqual(parseModelJSON('结果：\n```json\n'+json+'\n```\n完成。'),JSON.parse(json));
  assert.deepEqual(parseModelJSON([{type:'text',text:json}]),JSON.parse(json));
  assert.throws(()=>parseModelJSON('null'),{code:'format'});
  assert.throws(()=>parseModelJSON('[{"question":"nested"}]'),{code:'format'});
  assert.throws(()=>parseModelJSON('{"question":"unfinished'),{code:'format'});
});

test('truncation is rejected even if a prefix happens to be valid JSON',()=>{
  assert.throws(()=>parseModelCompletion(completion('{"summary":"partial"}','length')),{code:'length'});
});

test('blank final answers cannot be substituted with reasoning or refusals',()=>{
  assert.throws(()=>parseModelCompletion(completion('   ','stop',{reasoning_content:'{"question":"not a final answer"}'})),{code:'empty'});
  assert.throws(()=>parseModelCompletion(completion('','content_filter')),{code:'refusal'});
  assert.throws(()=>parseModelCompletion(completion('','stop',{refusal:'No'})),{code:'refusal'});
});

test('portrait requests enable JSON output, migrate the old default and allow a complete answer',async t=>{
  const state=newAtlas();state.onboarding.picks.skills=['Python'];const before=structuredClone(state);let body;
  t.mock.method(globalThis,'fetch',async(url,options)=>{body=JSON.parse(options.body);return reply(completion(JSON.stringify({summary:'你选择了编程技能。',topics:[{module:'expertise',label:'Python',evidence:[{sourceId:'choice:skills',quote:'Python'}]}]})));});
  const result=await callAtlasAI('portrait',state,{},connection);
  assert.equal(body.model,'deepseek-flash');assert.deepEqual(body.response_format,{type:'json_object'});assert.deepEqual(body.thinking,{type:'disabled'});assert.equal(body.max_tokens,6000);
  assert.equal(result.mode,'ai');assert.ok(result.topics.some(t=>t.label==='Python'));assert.deepEqual(state,before);
});

test('a truncated portrait is regenerated once with more room and the same sources',async t=>{
  const sent=[];t.mock.method(globalThis,'fetch',async(url,options)=>{sent.push(JSON.parse(options.body));return reply(sent.length===1?completion('{"question":"cut','length'):completion('{"question":"complete"}'));});
  assert.equal((await requestModelJSON(connection,messages,{maxTokens:6000})).question,'complete');
  assert.equal(sent.length,2);assert.equal(sent[1].max_tokens,8192);assert.deepEqual(sent[0].messages[1],sent[1].messages[1]);assert.ok(!sent[1].messages[0].content.includes('"cut'));
});

test('empty and malformed answers retry once; persistent failure keeps its specific reason',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return reply(completion('   '));});
  await assert.rejects(requestModelJSON(connection,messages),{code:'empty'});assert.equal(calls,2);
  calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return reply(completion(calls===1?'not JSON':'{"question":"recovered"}'));});
  assert.equal((await requestModelJSON(connection,messages)).question,'recovered');assert.equal(calls,2);
});

test('authentication errors, refusals and cancellation do not trigger extra paid requests',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response(JSON.stringify({error:{message:'Invalid key'}}),{status:401});});
  await assert.rejects(requestModelJSON(connection,messages),/Invalid key/);assert.equal(calls,1);
  calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return reply(completion('','content_filter'));});
  await assert.rejects(requestModelJSON(connection,messages),{code:'refusal'});assert.equal(calls,1);
  const controller=new AbortController();controller.abort();
  await assert.rejects(requestModelJSON(connection,messages,{signal:controller.signal}),{name:'AbortError'});assert.equal(calls,1);
});

test('valid but wrong-schema JSON is never silently shown as an AI portrait',async t=>{
  t.mock.method(globalThis,'fetch',async()=>reply(completion('{"question":"wrong action"}')));
  await assert.rejects(callAtlasAI('portrait',newAtlas(),{},connection),/缺少人物画像/);
});

test('relay preserves structured output, bounded budgets and finish reasons without reasoning',async()=>{
  const request=new Request('https://test.local/api/coach',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:'deepseek',key:'test-key',body:{model:'deepseek-chat',messages,max_tokens:6000,response_format:{type:'json_object',extra:'discard'},thinking:{type:'disabled',extra:'discard'},arbitrary:'discard'}})});
  let body;const response=await handleAPI(request,async(url,opt)=>{body=JSON.parse(opt.body);return reply(completion(null,'length',{reasoning_content:'must not forward'}));});
  assert.equal(body.max_tokens,6000);assert.equal(body.model,'deepseek-flash');assert.deepEqual(body.response_format,{type:'json_object'});assert.deepEqual(body.thinking,{type:'disabled'});assert.equal(body.arbitrary,undefined);
  const data=await response.json();assert.equal(data.choices[0].finish_reason,'length');assert.equal(data.choices[0].message.content,'');assert.ok(!JSON.stringify(data).includes('must not forward'));
});

test('relay and direct clients both recover from an empty final answer',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async(url,opt)=>handleAPI(new Request('https://test.local/api/coach',{...opt}),async()=>{calls++;return reply(completion(calls===1?'':'{"question":"complete"}'));}));
  const result=await requestModelJSON({...connection,direct:false},messages);assert.equal(result.question,'complete');assert.equal(calls,2);
});

test('enabled DeepSeek reasoning is sent directly and through the relay, never parsed as the final answer',async t=>{
  const sent=[];
  const upstream=async(url,opt)=>{sent.push(JSON.parse(opt.body));return reply(completion('{"question":"answer"}','stop',{reasoning_content:'hidden'}));};
  t.mock.method(globalThis,'fetch',async(url,opt)=>url==='/api/coach'?handleAPI(new Request('https://test.local/api/coach',opt),upstream):upstream(url,opt));
  for(const direct of [true,false]){
    const result=await requestModelJSON({...connection,direct,thinking:true},messages,{maxTokens:6000});
    assert.deepEqual(result,{question:'answer'});
  }
  for(const body of sent){assert.deepEqual(body.thinking,{type:'enabled'});assert.ok(body.max_tokens>=12000);assert.equal(body.temperature,undefined);assert.equal(body.response_format.type,'json_object');}
});

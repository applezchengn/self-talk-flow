const ENDPOINTS={deepseek:'https://api.deepseek.com/v1/chat/completions',openai:'https://api.openai.com/v1/chat/completions',qwen:'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',moonshot:'https://api.moonshot.cn/v1/chat/completions',siliconflow:'https://api.siliconflow.cn/v1/chat/completions'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});

export async function handleAPI(request,fetcher=fetch) {
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  const origin=request.headers.get('Origin');
  if(origin && origin!==new URL(request.url).origin)return json({error:'Cross-origin requests are not allowed'},403);
  if(!request.headers.get('Content-Type')?.includes('application/json'))return json({error:'Expected JSON'},415);
  if(Number(request.headers.get('Content-Length'))>160000)return json({error:'Request too large'},413);
  try{
    const reader=request.body?.getReader();if(!reader)return json({error:'Missing body'},400);
    const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>160000){await reader.cancel();return json({error:'Request too large'},413);}chunks.push(value);}
    const bytes=new Uint8Array(size);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length;}
    const data=JSON.parse(new TextDecoder().decode(bytes));
    if(!Object.hasOwn(ENDPOINTS,data.provider))return json({error:'Unsupported model provider'},400);
    if(typeof data.key!=='string'||data.key.length<5||data.key.length>500||/[\r\n]/.test(data.key))return json({error:'Invalid API key'},400);
    const body=data.body;if(!body||typeof body.model!=='string'||body.model.length>150||!Array.isArray(body.messages)||body.messages.length>20)return json({error:'Invalid request'},400);
    if(body.messages.some(m=>!['system','user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>80000))return json({error:'Invalid messages'},400);
    const tokens=Number(body.max_tokens),deep=data.provider==='deepseek'&&body.thinking?.type==='enabled';
    const upstreamBody={model:data.provider==='deepseek'&&body.model==='deepseek-chat'?'deepseek-flash':body.model,messages:body.messages,temperature:0.65,max_tokens:Number.isFinite(tokens)?Math.max(1,Math.min(Math.floor(tokens)||1200,deep?16384:8192)):1200};
    if(['deepseek','openai'].includes(data.provider)&&body.response_format?.type==='json_object')upstreamBody.response_format={type:'json_object'};
    if(data.provider==='deepseek'){
      upstreamBody.thinking={type:deep?'enabled':'disabled'};
      if(deep)delete upstreamBody.temperature;
    }
    const upstream=await fetcher(ENDPOINTS[data.provider],{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${data.key}`},body:JSON.stringify(upstreamBody),signal:AbortSignal.timeout(deep?150000:90000),redirect:'error'});
    if(!upstream.ok){const status=upstream.status;return json({error:status===401?'密钥无效或已失效，请重新连接。':status===429?'模型服务限流或余额不足，请稍后重试。':status===404?'找不到模型，请检查模型名称。':`模型服务返回错误（${status}）。`},status>=400&&status<600?status:502);}
    const result=await upstream.json(),choice=result.choices?.[0];
    if(!choice||!choice.message)return json({error:'模型接口缺少回复字段，请稍后重试。'},502);
    const value=choice.message.content,content=typeof value==='string'?value:Array.isArray(value)?value.filter(b=>b?.type==='text'&&typeof b.text==='string').map(b=>b.text).join(''):'';
    const reasons=['stop','length','content_filter','insufficient_system_resource','tool_calls'];
    const reason=content.length>50000?'length':reasons.includes(choice.finish_reason)?choice.finish_reason:null;
    return json({choices:[{finish_reason:reason,message:{content:content.slice(0,50000),...(choice.message.refusal?{refusal:'refused'}:{})}}]});
  }catch(error){return json({error:error.name==='TimeoutError'?'模型响应超时，请重试。':'请求未完成，请检查输入和网络后重试。'},error instanceof SyntaxError?400:502);}
}

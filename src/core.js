export const VERSION = 1;
export const STORAGE_KEY = 'echo-talk-flow-v1';
export const uid = () => globalThis.crypto.randomUUID();
export const today = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const clean = (s, n=20000) => typeof s === 'string' ? s.slice(0,n) : '';

export const STARTER_AREAS = [
  {id:'expertise',name:'知识与技能',subtitle:'把你懂的，讲得让人懂',color:'sage',icon:'orbit',kind:'熟悉领域'},
  {id:'experience',name:'经历与项目',subtitle:'让经历成为有说服力的故事',color:'peach',icon:'layers',kind:'熟悉领域'},
  {id:'explore',name:'兴趣探索',subtitle:'为好奇心，留一扇打开的门',color:'lavender',icon:'spark',kind:'探索领域'},
  {id:'identity',name:'自我与表达',subtitle:'找到属于你自己的叙事',color:'blue',icon:'fingerprint',kind:'熟悉领域'},
];

const QUESTIONS = {
  expertise: ['选一个你熟悉的概念。你会怎样向一个完全不了解它的人解释？','你所在的领域里，有什么经常被误解的观点？你的理解是什么？','你最近掌握的一项技能，能解决什么具体问题？','你会怎样判断自己真正理解了一个知识点，而不只是记住了它？'],
  experience: ['如果只能用一个项目介绍你，你会选哪一个？为什么？','回想一次没有标准答案的任务。你怎样做出自己的判断？','讲一次你改变做法的经历。是什么证据让你改变了主意？','在一次合作里，你独特的贡献是什么？用一个具体片段说明。'],
  explore: ['最近让你好奇的一个问题是什么？说说你目前的看法，以及还不确定的地方。','关于你最近关注的话题，你最想验证的一个假设是什么？','你正在探索的领域，和你已有的知识有什么意外的连接？','你最近读到的一个观点，哪些部分让你认同，哪些让你犹豫？'],
  identity: ['当别人问“你擅长什么”时，你希望怎样回答？给出一个能支撑它的例子。','别人通常因为什么事情来找你帮忙？这反映了什么能力？','有哪些观点是你亲自验证后形成的，而不只是听别人说过？','如果用三个关键词描述现在的你，你会选什么？它们各自有什么依据？'],
};
export function initialState() {
  return {version:VERSION,profile:{name:'',bio:'',goal:'把自己，说清楚',language:'zh',minutes:8},areas:structuredClone(STARTER_AREAS),materials:[],sessions:[],memories:[],draft:null,settings:{provider:'deepseek',model:'deepseek-flash',dailyTime:'20:30'}};
}
export function localDayOffset(n) { const d=new Date();d.setDate(d.getDate()+n);return today(d); }
export function chooseArea(state, day=today()) {
  const counts = state.areas.map(a=>({area:a,count:state.sessions.filter(s=>s.areaId===a.id && s.date>=localDayOffset(-7)).length}));
  const min=Math.min(...counts.map(a=>a.count));const pool=counts.filter(a=>a.count===min);
  const seed=[...day].reduce((acc,c)=>acc+c.charCodeAt(0),0);
  return pool[seed % pool.length]?.area || state.areas[0];
}
export function questionFor(area,index=0) {
  const list=QUESTIONS[area.id];
  return list ? list[index % list.length] : `关于「${area.name}」，你现在最想说清楚的一个观点是什么？说说你的判断和依据。`;
}
export function guidedFollowup(answer,round,area) {
  if(round===1) return answer.trim().length<65 ? '先把镜头拉近一点：能举一个你亲自经历或观察到的例子吗？当时发生了什么，你具体做了什么？' : '你刚才的回答里，哪一点最能体现你自己的判断？请选一个具体细节，解释你为什么这样做或这样想。';
  return area.kind==='探索领域' ? '现在为自己的观点找一个反例：什么证据会让你改变看法？接下来你准备怎样验证？' : '如果对方只能记住一句话，你希望是哪一句？试着用“我的观点是……，因为……，例如……”重新说一遍，也说说适用的边界。';
}
export function guidedReview(messages) {
  const answers=messages.filter(m=>m.role==='user').map(m=>m.content);
  const last=answers.at(-1)||'';
  return {headline:'一次表达，留下一个新的起点',reflection:'这是一份引导练习回顾，不是模型评价。你的原话已保留；下面的框架可以帮助你自己复盘。',strengths:[],blindspots:[],rewrite:'我的观点是：［用一句话说出结论］\n我的依据是：［补充你亲自经历或查证的证据］\n一个具体例子是：［情境 → 你的行动 → 结果］\n它的边界是：［什么情况下，这个判断可能不成立］',nextQuestion:'把这次最重要的观点讲给一个不了解该领域的人听，哪些词还需要解释？',memories:last?[{text:last.slice(0,350),quote:last.slice(0,350)}]:[],checklist:['我有没有先说清结论？','例子能支撑我的结论吗？','我区分了事实、观点和不确定性吗？']};
}
export function streak(sessions, now=today()) {
  const dates=new Set(sessions.map(s=>s.date));let d=new Date(`${now}T12:00:00`);let count=0;
  if(!dates.has(today(d)))d.setDate(d.getDate()-1);
  while(dates.has(today(d))){count++;d.setDate(d.getDate()-1);}return count;
}
export function safeReview(input, messages=[]) {
  const all=messages.filter(x=>x.role==='user').map(x=>x.content).join('\n');
  const list=(v,n=5)=>Array.isArray(v)?v.slice(0,n).filter(s=>typeof s==='string').map(s=>clean(s,1500)):[];
  return {headline:clean(input?.headline,160)||'本次表达回顾',reflection:clean(input?.reflection,2500),strengths:list(input?.strengths),checklist:list(input?.checklist),blindspots:Array.isArray(input?.blindspots)?input.blindspots.slice(0,4).map(x=>({text:clean(x?.text,1200),question:clean(x?.question,800)})).filter(x=>x.text):[],rewrite:clean(input?.rewrite,5000),nextQuestion:clean(input?.nextQuestion,1200),memories:Array.isArray(input?.memories)?input.memories.slice(0,4).map(x=>({text:clean(x?.text,1200),quote:clean(x?.quote,1500)})).filter(x=>x.text && x.quote && all.includes(x.quote)):[]};
}
export function validateImport(raw) {
  if(!raw || raw.version!==VERSION || !Array.isArray(raw.areas) || !Array.isArray(raw.sessions) || !Array.isArray(raw.memories) || !Array.isArray(raw.materials)) throw new Error('这不是支持的回响备份文件（版本 1）。');
  if(!raw.areas.length || raw.areas.length>40 || raw.sessions.length>3000 || raw.materials.length>100 || raw.memories.length>8000)throw new Error('备份的记录数量超出限制。');
  const state=initialState();
  state.profile={name:clean(raw.profile?.name,60),bio:clean(raw.profile?.bio,12000),goal:clean(raw.profile?.goal,300),language:raw.profile?.language==='en'?'en':'zh',minutes:[5,8,15].includes(raw.profile?.minutes)?raw.profile.minutes:8};
  const colors=['sage','peach','lavender','blue']; const icons=['orbit','layers','spark','fingerprint'];
  state.areas=raw.areas.map((a,i)=>({id:clean(a.id,100)||uid(),name:clean(a.name,60)||'未命名领域',subtitle:clean(a.subtitle,200),color:colors.includes(a.color)?a.color:colors[i%4],icon:icons.includes(a.icon)?a.icon:'spark',kind:a.kind==='探索领域'?'探索领域':'熟悉领域'}));
  if(new Set(state.areas.map(a=>a.id)).size!==state.areas.length) throw new Error('备份中存在重复的领域 ID。');
  state.sessions=raw.sessions.map(s=>{if(!s || !Array.isArray(s.messages))throw new Error('练习记录格式错误。');const messages=s.messages.slice(0,40).filter(m=>m && ['user','assistant'].includes(m.role)).map(m=>({role:m.role,content:clean(m.content)}));return {id:clean(s.id,100)||uid(),areaId:clean(s.areaId,100),areaName:clean(s.areaName,80),date:/^\d{4}-\d{2}-\d{2}$/.test(s.date)?s.date:today(),createdAt:clean(s.createdAt,50),mode:s.mode==='ai'?'ai':'guided',messages,review:safeReview(s.review,messages)};});
  state.memories=raw.memories.map(m=>({id:clean(m?.id,100)||uid(),sessionId:clean(m?.sessionId,100),areaId:clean(m?.areaId,100),text:clean(m?.text,1500),quote:clean(m?.quote,1500),status:m?.status==='confirmed'?'confirmed':'pending',date:clean(m?.date,30)})).filter(m=>m.text);
  state.materials=raw.materials.map(m=>({id:clean(m?.id,100)||uid(),name:clean(m?.name,200),text:clean(m?.text,60000),date:clean(m?.date,30)}));
  state.settings={...state.settings,provider:['deepseek','openai','qwen','moonshot','siliconflow','ollama'].includes(raw.settings?.provider)?raw.settings.provider:'deepseek',model:clean(raw.settings?.model,100)||'deepseek-flash',dailyTime:/^\d{2}:\d{2}$/.test(raw.settings?.dailyTime)?raw.settings.dailyTime:'20:30'};
  if(raw.draft && state.areas.some(a=>a.id===raw.draft.areaId) && Array.isArray(raw.draft.messages))state.draft={id:clean(raw.draft.id,100)||uid(),areaId:raw.draft.areaId,date:/^\d{4}-\d{2}-\d{2}$/.test(raw.draft.date)?raw.draft.date:today(),mode:raw.draft.mode==='ai'?'ai':'guided',messages:raw.draft.messages.slice(0,12).filter(m=>m && ['user','assistant'].includes(m.role) && typeof m.content==='string').map(m=>({role:m.role,content:clean(m.content,12000)})),answer:clean(raw.draft.answer,12000),needsFollowup:!!raw.draft.needsFollowup};
  return state;
}
export function toMarkdown(state) {
  const lines=['# 回响 · 我的表达档案','',`导出日期：${today()}`,'',`称呼：${state.profile.name||'未设置'}`,`目标：${state.profile.goal}`,'',state.profile.bio,'','## 已确认观点',''];
  for(const m of state.memories.filter(m=>m.status==='confirmed'))lines.push(`### ${m.date} · ${state.areas.find(a=>a.id===m.areaId)?.name||'已归档领域'}`,m.text,'',`> 来源原话：${m.quote.replace(/\n/g,'\n> ')}`,'');
  lines.push('## 练习记录','');for(const s of state.sessions){lines.push(`### ${s.date} · ${s.areaName}`,`模式：${s.mode==='ai'?'AI 对话':'引导练习'}`,'');for(const m of s.messages)lines.push(`**${m.role==='user'?'我':'回响'}**`,m.content,'');lines.push('**回顾**',s.review?.reflection||'',s.review?.rewrite||'','');}return lines.join('\n');
}

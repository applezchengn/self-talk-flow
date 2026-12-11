import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const files={'/':'index.html','/app.js':'src/app.js','/core.js':'src/core.js','/ai.js':'src/ai.js','/vault.js':'src/vault.js','/files.js':'src/files.js','/atlas.js':'src/atlas.js','/atlas-ai.js':'src/atlas-ai.js','/style.css':'src/style.css','/favicon.svg':'public/favicon.svg'};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const assets={};
await mkdir(path.join(root,'dist/server'),{recursive:true});await mkdir(path.join(root,'dist/client'),{recursive:true});await mkdir(path.join(root,'dist/.openai'),{recursive:true});
for(const [route,file] of Object.entries(files)){const body=await readFile(path.join(root,file),'utf8');assets[route]={body,type:types[path.extname(file)]};await writeFile(path.join(root,'dist/client',route==='/'?'index.html':route.slice(1)),body);}
// Relative URLs allow publishing under a GitHub Pages repository subpath.
await writeFile(path.join(root,'dist/client/index.html'),assets['/'].body.replaceAll('href="/','href="./').replaceAll('src="/','src="./'));
const sources=await Promise.all(['src/core.js','src/ai.js','src/vault.js','src/files.js','src/atlas.js','src/atlas-ai.js','src/app.js'].map(f=>readFile(path.join(root,f),'utf8')));
const inline=sources.map(s=>s.replace(/^import .*?;\r?\n/gm,'').replace(/^export /gm,'')).join('\n');
const standalone=assets['/'].body.replace('<link rel="stylesheet" href="/style.css" />',`<style>${assets['/style.css'].body}</style>`).replace('<script type="module" src="/app.js"></script>',`<script type="module">${inline.replaceAll('</script','<\\/script')}</script>`).replace('href="/favicon.svg"',`href="data:image/svg+xml,${encodeURIComponent(assets['/favicon.svg'].body)}"`);
await writeFile(path.join(root,'dist/talk-flow.html'),standalone);
await mkdir(path.join(root,'docs'),{recursive:true});
await writeFile(path.join(root,'docs/index.html'),standalone);
let handler=await readFile(path.join(root,'server/handler.js'),'utf8');handler=handler.replace('export async function handleAPI','async function handleAPI');
const worker=`${handler}\nconst assets=${JSON.stringify(assets)};\nexport default {async fetch(request){const url=new URL(request.url);if(url.pathname==='/api/coach')return handleAPI(request);if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});const asset=assets[url.pathname];if(!asset)return new Response('Not found',{status:404});return new Response(request.method==='HEAD'?null:asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), geolocation=()'}});}};\n`;
await writeFile(path.join(root,'dist/server/index.js'),worker);
try{await copyFile(path.join(root,'.openai/hosting.json'),path.join(root,'dist/.openai/hosting.json'));}catch(err){if(err.code!=='ENOENT')throw err;}
console.log(`Built dependency-free Worker (${Math.round(Buffer.byteLength(worker)/1024)} KB) and static site in dist/client.`);

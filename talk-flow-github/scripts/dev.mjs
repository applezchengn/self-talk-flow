import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {handleAPI} from '../server/handler.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const files={'/':'index.html','/index.html':'index.html','/app.js':'src/app.js','/core.js':'src/core.js','/ai.js':'src/ai.js','/vault.js':'src/vault.js','/files.js':'src/files.js','/atlas.js':'src/atlas.js','/atlas-ai.js':'src/atlas-ai.js','/style.css':'src/style.css','/favicon.svg':'public/favicon.svg'};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const port=Number(process.env.PORT)||4173;
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,`http://localhost:${port}`);
    if(url.pathname==='/api/coach'){
      const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>160000){res.writeHead(413,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Request too large'}));return;}chunks.push(c);}
      const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
      const response=await handleAPI(request);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
    const file=files[url.pathname];if(!file){res.writeHead(404);res.end('Not found');return;}
    const content=await readFile(path.join(root,file));res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), geolocation=()'});res.end(req.method==='HEAD'?undefined:content);
  }catch{res.writeHead(500);res.end('The request could not be completed.');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Talk Flow ready: http://localhost:${port}`));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));

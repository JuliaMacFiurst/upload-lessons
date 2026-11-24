import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const result=await build({
  stdin:{contents:`import React from 'react'; import { createRoot } from 'react-dom/client'; import StudioEditor from './components/creative-studio/StudioEditor'; createRoot(document.getElementById('root')).render(React.createElement(StudioEditor,{ownerId:'browser-test-admin'}));`,resolveDir:root,sourcefile:'studio-harness.tsx',loader:'tsx'},
  bundle:true,platform:'browser',format:'iife',write:false,
  plugins:[{name:'studio-test-boundaries',setup(build){
    build.onResolve({filter:/\.module\.css$/},()=>({path:'css-module',namespace:'studio-test'}));
    build.onResolve({filter:/AdminTabs$|AdminLogout$/},args=>({path:args.path,namespace:'studio-test'}));
    build.onLoad({filter:/.*/,namespace:'studio-test'},args=>({contents:args.path==='css-module'?'export default new Proxy({}, {get:(_,key)=>String(key)});':'export const AdminTabs=()=>null; export const AdminLogout=()=>null;',loader:'js'}));
  }}]
});
const bundle=result.outputFiles[0]?.contents;
if(!bundle)throw Error('Browser bundle missing');
const css=await readFile(resolve(root,'pages/admin/creative-studio/studio.module.css'));
const stories=new Map();const blobs=new Map();let revision=0;
const updatedAt=()=>new Date(Date.UTC(2026,10,24,0,0,revision++)).toISOString();
const json=(res,status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
const body=async req=>{let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>31_000_000)throw Error('Body too large')}return JSON.parse(raw)};
createServer(async(req,res)=>{
  if(req.url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle);return}
  if(req.url==='/style.css'){res.setHeader('Content-Type','text/css');res.end(css);return}
  if(req.url?.startsWith('/api/admin/creative-studio/projects')){
    try{
      const url=new URL(req.url,'http://127.0.0.1:4271');const parts=url.pathname.split('/').filter(Boolean);const id=parts[4];const action=parts[5];
      if(!id&&req.method==='GET')return json(res,200,{projects:[...stories.values()].map(x=>({id:x.project.id,storyId:x.id,title:x.project.title,status:x.status}))});
      if(!id&&req.method==='POST'){const {project}=await body(req);const storyId=randomUUID();const timestamp=updatedAt();const saved={...project,library:{...project.library,storyId,serverUpdatedAt:timestamp}};stories.set(storyId,{id:storyId,project:saved,status:'draft',updatedAt:timestamp});return json(res,201,{project:saved})}
      const story=stories.get(id);if(!story)return json(res,404,{error:'Project not found'});
      if(!action&&req.method==='GET')return json(res,200,{project:story.project,status:story.status});
      if(!action&&req.method==='PUT'){const {project}=await body(req);if(project.library?.serverUpdatedAt!==story.updatedAt)return json(res,409,{error:'Conflict'});story.updatedAt=updatedAt();story.project={...project,library:{...project.library,serverUpdatedAt:story.updatedAt}};return json(res,200,{project:story.project})}
      if(action==='media'&&req.method==='POST'){const request=await body(req);const match=/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(request.imageBase64||'');if(!match)return json(res,400,{error:'Invalid image'});const file=Buffer.from(match[2],'base64');const key=`mock/${id}/${randomUUID()}.webp`;if(request.kind==='source')blobs.set(`${id}:${request.assetId}`,{file,mime:match[1]});return json(res,200,{key,url:`http://127.0.0.1:4271/r2/${encodeURIComponent(key)}`,mime:'image/webp',width:900,height:1350,sizeBytes:file.length})}
      if(action==='asset'&&req.method==='GET'){const item=blobs.get(`${id}:${url.searchParams.get('assetId')}`);if(!item)return json(res,404,{error:'Asset not found'});res.setHeader('Content-Type',item.mime);res.end(item.file);return}
      if(action==='publish'&&req.method==='POST'){const request=await body(req);if(request.expectedUpdatedAt!==story.updatedAt)return json(res,409,{error:'Conflict'});const count=story.project.document.pages.length*3;if(request.exports?.length!==count)return json(res,400,{error:'Missing exports'});story.status='exported';story.updatedAt=updatedAt();story.project={...story.project,library:{...story.project.library,serverUpdatedAt:story.updatedAt}};return json(res,200,{project:story.project,storyId:id,slug:story.project.library.slug,status:story.status})}
      return json(res,405,{error:'Method not allowed'});
    }catch(error){return json(res,500,{error:error.message})}
  }
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/style.css"></head><body style="margin:0"><div id="root"></div><script src="/bundle.js"></script></body></html>');
}).listen(4271,'127.0.0.1',()=>console.log('Creative Studio browser harness: http://127.0.0.1:4271'));

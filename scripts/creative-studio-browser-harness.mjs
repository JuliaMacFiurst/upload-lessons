import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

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
createServer((req,res)=>{
  if(req.url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle);return}
  if(req.url==='/style.css'){res.setHeader('Content-Type','text/css');res.end(css);return}
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/style.css"></head><body style="margin:0"><div id="root"></div><script src="/bundle.js"></script></body></html>');
}).listen(4271,'127.0.0.1',()=>console.log('Creative Studio browser harness: http://127.0.0.1:4271'));

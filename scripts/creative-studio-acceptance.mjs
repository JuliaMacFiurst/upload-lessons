/** Run with PLAYWRIGHT_MODULE if Playwright is installed outside this checkout. */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const output = resolve(process.env.STUDIO_QA_OUT || `/tmp/studio-acceptance-${Date.now()}`);
await mkdir(output, {recursive:true});
const tsx = require.resolve('tsx');
const node = process.execPath;
const origin = 'http://127.0.0.1:4271';
const results = [];
const existing = await fetch(origin, {signal:AbortSignal.timeout(500)}).catch(()=>null);
if (existing) throw Error('Port 4271 is occupied. Stop the existing QA server before starting an isolated run.');
const server = spawn(node,[join(root,'scripts/creative-studio-browser-harness.mjs')],{
  cwd:root, env:{...process.env,STUDIO_QA_CVC:'1',STUDIO_QA_LIVE_MEDIA:'0'},stdio:'inherit',
});
let startupError;
const serverClosed = new Promise(done=>{
  server.once('error',error=>{startupError=error;done();});
  server.once('close',code=>{startupError??=Error(`QA server exited (${code})`);done();});
});
async function run(name,args,env={},cwd=output) {
  const child=spawn(node,args,{cwd,env:{...process.env,...env},stdio:'inherit'});
  const timer=setTimeout(()=>child.kill(),180_000);
  const outcome=await new Promise(done=>{
    child.once('error',error=>done({message:error.message}));
    child.once('close',(code,signal)=>done({code,signal}));
  });
  clearTimeout(timer);
  results.push({name,...outcome,status:outcome.code===0?'PASS':'FAIL'});
}
const script = name => join(root,'scripts',`creative-studio-${name}.mjs`);
try {
  let ready=false;
  for(let attempt=0;attempt<60 && !startupError;attempt++) {
    if(await fetch(origin+'/qa-cvc.js',{signal:AbortSignal.timeout(500)}).then(response=>response.ok).catch(()=>false)){ready=true;break;}
    await new Promise(done=>setTimeout(done,100));
  }
  if(!ready) throw startupError ?? Error('QA harness not ready');
  await run('CVC capacity and persistence',[script('cvc-browser-check')],{CVC_REPORT_PATH:join(output,'capacity.json')});
  await run('UI workflow and independent probes',[script('cvc1r-check')],{STUDIO_QA_OUT:join(output,'workflow')});
  for(const [name,test] of [
    ['Publication, backup and media recovery','v36-owner-check'],
    ['Styles, export and mocked publication','v36-check'],
    ['Fonts, overrides and history','v36-font-bulk-check'],
  ]) await run(name,['--import',tsx,script(test)]);
} catch(error) {
  results.push({name:'QA setup',status:'FAIL',message:error.message});
} finally {
  server.kill();
  await serverClosed;
  const status=results.every(result=>result.status==='PASS')?'PASS':'FAIL';
  const reportPath=join(output,'report.json');
  await writeFile(reportPath,JSON.stringify({status,results},null,2));
  process.exitCode=status==='PASS'?0:1;
  console.log(`${status} · ${reportPath}`);
}

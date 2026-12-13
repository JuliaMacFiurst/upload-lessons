/** Run against STUDIO_QA_CVC=1 node scripts/creative-studio-browser-harness.mjs. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';

const profile = await mkdtemp(join(tmpdir(), 'studio-cvc-chrome-'));
const chrome = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless', '--disable-background-networking', '--no-first-run', '--remote-debugging-pipe', `--user-data-dir=${profile}`,
], {stdio:['ignore','ignore','ignore','pipe','pipe']});
let nextId = 0;
const pending = new Map();
const exited = once(chrome, 'exit').catch(() => []);
const stop = setTimeout(() => chrome.kill(), 90_000);
let buffer = '';
chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  buffer += chunk;
  for (let end; (end = buffer.indexOf('\0')) !== -1;) {
    const message = JSON.parse(buffer.slice(0,end));
    buffer = buffer.slice(end+1);
    const resolve = pending.get(message.id);
    if (resolve) {pending.delete(message.id);resolve(message);}
  }
});
async function send(method, params, sessionId) {
  const id = ++nextId;
  const reply = await Promise.race([
    new Promise(resolve => {
      pending.set(id, resolve);
      chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
    }),
    exited.then(() => {throw Error('Chrome exited before QA completed');}),
  ]);
  if (reply.error) throw Error(reply.error.message);
  return reply.result;
}
try {
  const {targetId} = await send('Target.createTarget',{url:'about:blank'});
  const {sessionId} = await send('Target.attachToTarget',{targetId,flatten:true});
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},sessionId);
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  await send('Page.navigate',{url:'http://127.0.0.1:4271/'},sessionId);
  for(let attempt=0; attempt<60; attempt++) {
    if(await evaluate("location.origin === 'http://127.0.0.1:4271' && !!document.querySelector('.root')")) break;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  await evaluate("new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/qa-cvc.js';s.onload=()=>resolve(true);s.onerror=reject;document.head.append(s)})");
  const report = await evaluate('cvcQa.browserSuite()');
  assert.equal(report.checks.rows,396);
  await send('Page.reload',{},sessionId);
  for(let attempt=0; attempt<60; attempt++) {
    if(await evaluate("!!document.querySelector('option[value=forest-workshop]')")) break;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  await evaluate("new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/qa-cvc.js';s.onload=()=>resolve(true);s.onerror=reject;document.head.append(s)})");
  report.checks.editor = await evaluate(`cvcQa.compareEditor(${report.checks.exactRow.lineCount})`);
  if (process.env.CVC_REPORT_PATH) await writeFile(process.env.CVC_REPORT_PATH, JSON.stringify(report,null,2));
  console.log(JSON.stringify(report.checks,null,2));
} finally {
  clearTimeout(stop);
  chrome.kill();
  await exited;
  await rm(profile,{recursive:true,force:true});
}

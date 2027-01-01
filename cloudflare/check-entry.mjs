import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,copyFile,cp} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import browser from '../tools/browser.cjs';

const base=fileURLToPath(new URL('.',import.meta.url));
const cwd=path.join(base,'.wrangler','entry-test');
const tmp=path.join(cwd,'tmp');
const site=path.join(cwd,'site');
const url='http://127.0.0.1:8794/';
await mkdir(tmp,{recursive:true});
await mkdir(site,{recursive:true});
for (const name of ['index.html','online.html','_redirects'])
  await copyFile(path.resolve(base,'..',name),path.join(site,name));
await cp(path.join(base,'public','art'),path.join(site,'art'),{recursive:true});
const server=spawn(process.execPath,['--no-warnings',path.join(base,'node_modules/wrangler/wrangler-dist/cli.js'),
  'pages','dev','site','--ip','127.0.0.1','--port','8794','--inspector-port','9248','--show-interactive-dev-session=false',
  '--compatibility-date','2026-07-01','--log-level','warn'],{cwd,windowsHide:true,stdio:'inherit',
    env:{...process.env,TMP:tmp,TEMP:tmp,WRANGLER_SEND_METRICS:'false'}});
try {
  let response;
  for (let i=0;i<100;i++) {
    if (server.exitCode!==null) throw Error('test Pages server stopped early');
    response=await fetch(url,{redirect:'manual'}).catch(()=>null);
    if (response) break;
    await wait(250);
  }
  const bytes=(await response.arrayBuffer()).byteLength;
  console.log('Root response',response.status,bytes,response.headers.get('location'));
  assert.equal(response.status,200);
  assert(bytes<1024*1024);
  await browser.run(async b=>{
    const p=await b.newPage();
    p.setDefaultTimeout(10000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const {promise,resolve}=Promise.withResolvers();
    await p.route('**/art/**',async route=>{await promise; await route.continue()});
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForSelector('.actor');
    await p.click('#heat [data-n="3"]');
    assert.equal(await p.getAttribute('#desk','data-heat'),'3');
    assert.equal(p.url(),url);
    resolve();
    await p.waitForSelector('.card-top canvas[width="1500"]');
    await p.waitForFunction(()=>document.querySelector('.city img').naturalWidth>0);
    assert.equal(await p.locator('.city img').evaluate(img=>new URL(img.src).pathname),'/art/desk/background-web.webp');
    await p.reload();
    await p.waitForSelector('#desk[data-heat="3"] .actor');
    await p.goto(url+'?mode=dlh');
    await p.waitForSelector('#app:not([hidden])');
    assert.deepEqual(errors,[]);
    console.log('Root rewrite, slow network, assets, saves and workshop passed');
  });
} finally {
  server.kill();
}

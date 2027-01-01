import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export function start(test=false) {
  const cwd=fileURLToPath(new URL('.',import.meta.url));
  const env={...process.env,WRANGLER_SEND_METRICS:'false'};
  if (process.platform==='win32') {
    // workerd 需要能够在临时目录里创建本地状态文件。
    env.TEMP=env.TMP=fileURLToPath(new URL('.wrangler/tmp',import.meta.url));
    mkdirSync(env.TEMP,{recursive:true});
  }
  return spawn(process.execPath,['--no-warnings','node_modules/wrangler/wrangler-dist/cli.js',
    'pages','dev','-c','wrangler.jsonc','-c','signal/wrangler.jsonc','--ip','127.0.0.1',
    '--port','8788',...(test?['--log-level','warn','--show-interactive-dev-session=false']:[])],
    {cwd,windowsHide:true,stdio:'inherit',env});
}
if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const child=start();
  child.on('exit',code=>{ process.exitCode=code ?? 0; });
  process.once('SIGINT',()=>child.kill());
  process.once('SIGTERM',()=>child.kill());
}

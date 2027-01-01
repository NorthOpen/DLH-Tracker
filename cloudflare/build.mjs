import {copyFile, lstat, mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const base=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(base,'cloudflare','public');
const sheet='DeadLockHeart-CharacterSheet/out';
const online=await readFile(path.join(base,'online.html'),'utf8');
const files=new Set(['DL卡片制作器.html']);
for (const [name] of online.matchAll(/\.\/art\/[a-zA-Z0-9_./-]+/g)) {
  if (name.includes('..')) throw Error('异常素材路径 '+name);
  files.add(name.slice(2));
}
if (Buffer.byteLength(online)>1024*1024 || !files.has('art/desk/background-web.webp'))
  throw Error('请重新构建轻量网页入口');
const extra={
  'index.html':online,
  '_routes.json':JSON.stringify({version:1,include:['/room'],exclude:[]}),
  '_headers':'/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n',
  '404.html':'<!doctype html><meta charset="utf-8"><title>404</title><a href="/">返回战役桌面</a>'
};

async function walk(root,relative,visit) {
  for (const item of await readdir(path.join(root,relative),{withFileTypes:true})) {
    const name=path.posix.join(relative,item.name);
    if (item.isDirectory()) await walk(root,name,visit);
    else if (item.isFile()) visit(name);
    else throw Error('不能发布符号链接 '+name);
  }
}
await walk(base,sheet,name=>files.add(name));
if (!files.has(sheet+'/车卡器入口.html')) throw Error('缺少车卡器离线成品');
await mkdir(out,{recursive:true});
if ((await lstat(out)).isSymbolicLink()) throw Error('请使用独立的 public 输出目录');
await walk(out,'',name=>{
  if (!files.has(name) && !Object.hasOwn(extra,name)) throw Error('输出目录中存在额外文件，请先移出 '+name);
});
let largest=0;
for (const name of files) {
  const src=path.join(base,name), dest=path.join(out,name);
  const stat=await lstat(src);
  if (!stat.isFile() || stat.size>25*1024*1024) throw Error('文件类型异常或超过 Pages 的 25 MiB 限制 '+name);
  largest=Math.max(largest,stat.size);
  await mkdir(path.dirname(dest),{recursive:true});
  await copyFile(src,dest);
}
for (const [name,data] of Object.entries(extra)) await writeFile(path.join(out,name),data);
console.log('Pages · '+(files.size+Object.keys(extra).length)+' files · largest '+(largest/1048576).toFixed(2)+' MiB');

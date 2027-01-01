import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import {createHash,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {start} from './local.mjs';
const {WebSocket}=createRequire(new URL('../tools/package.json',import.meta.url))('ws');

const origin='http://127.0.0.1:8788';
const endpoint='ws://127.0.0.1:8788/room';
const child=start(true);
const sockets=[];
async function connect(id,login) {
  const client=new WebSocket(endpoint,'dlht.'+id,{origin,handshakeTimeout:5000});
  sockets.push(client);
  await once(client,'open');
  client.send(JSON.stringify(login));
  return client;
}
async function read(client) {
  const [raw]=await once(client,'message',{signal:AbortSignal.timeout(5000)});
  return JSON.parse(raw);
}

try {
  for (let i=0;;i++) {
    assert.equal(child.exitCode,null,'Wrangler exited early');
    const r=await fetch(origin+'/room').catch(()=>null);
    if (r?.status===426) break;
    if (i>100) throw Error('Pages did not start on '+origin+' · '+r?.status);
    await wait(250);
  }
  const key=randomBytes(32).toString('hex');
  const id=createHash('sha256').update(key).digest('hex');
  const denied=await connect(id,{key:randomBytes(32).toString('hex')});
  assert.equal((await once(denied,'close',{signal:AbortSignal.timeout(5000)}))[0],1008);
  const instance=randomBytes(32).toString('hex');
  let host=await connect(id,{key,instance});
  const ready=await read(host);
  assert.equal(ready.invite,origin+'/#room='+id);
  assert.match(ready.qr,/^data:image\/gif;base64,/);
  const duplicate=await connect(id,{key,instance:randomBytes(32).toString('hex')});
  assert.equal((await once(duplicate,'close',{signal:AbortSignal.timeout(5000)}))[0],4001);
  const peer=read(host);
  const guest=await connect(id,{id});
  assert.equal((await read(guest)).type,'ready');
  const joined=await peer;
  assert.equal(joined.type,'peer');
  await wait(12000);
  let awayCount=0;
  guest.on('message',raw=>{ if (JSON.parse(raw).type==='away') awayCount++; });
  const invalid=await connect(id,{key:randomBytes(32).toString('hex'),instance,takeover:true});
  assert.equal((await once(invalid,'close',{signal:AbortSignal.timeout(5000)}))[0],1008);
  for (const login of [{key,instance},{key,instance:randomBytes(32).toString('hex'),takeover:true}]) {
    const previous=once(host,'close',{signal:AbortSignal.timeout(5000)});
    host=await connect(id,login);
    const messages=[];
    host.on('message',raw=>messages.push(JSON.parse(raw)));
    await once(host,'message',{signal:AbortSignal.timeout(5000)});
    assert.equal((await previous)[0],4003);
    for (let n=0;n<40 && messages.length<2;n++) await wait(50);
    assert.equal(messages[0].invite,ready.invite);
    assert.deepEqual(messages[1],joined);
    assert.equal(awayCount,0);
  }
  console.log('Pages /room · reload over stale socket, authorized transfer and guest continuity passed');
  const retry=read(host);
  guest.send(JSON.stringify({type:'retry'}));
  assert.deepEqual(await retry,joined);
  const away=read(guest);
  host.close();
  assert.equal((await away).type,'away');
  guest.close();
  console.log('Pages /room · host proof, duplicate host, invite and offline event passed');
  const test=spawn(process.execPath,['../tools/check_room.cjs'],{windowsHide:true,stdio:'inherit',
    env:{...process.env,ROOM_PAGES:'1'}});
  const [code]=await once(test,'exit');
  assert.equal(code,0);
} finally {
  for (const socket of sockets) socket.terminate();
  child.kill();
}

// 房间服务只做静态分发与 WebRTC 信令交换。重启后凭主持端的密钥重建同一房间。
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash,randomUUID} = require('node:crypto');
const {WebSocketServer,WebSocket} = require('ws');
const qr = require('qrcode-generator');
const root = path.resolve(__dirname,'..');
const sheetPath = '/DeadLockHeart-CharacterSheet/out/';
const sheetDir = path.join(root,sheetPath);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.webp':'image/webp',
  '.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.ico':'image/x-icon','.wasm':'application/wasm'};
function files(req,res) {
  const fail = () => res.writeHead(404).end();
  if (!['GET','HEAD'].includes(req.method)) return fail();
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch { return fail(); }
  let file;
  if (name === '/' || name === '/index.html') file = path.join(root,'index.html');
  else if (name.startsWith(sheetPath) && !/[\\:\x00]/.test(name)) {
    file = path.resolve(sheetDir,name.slice(sheetPath.length));
    if (!file.startsWith(sheetDir) || !Object.hasOwn(mime,path.extname(file))) return fail();
  } else return fail();
  fs.stat(file,(error,stat)=>{
    if (error || !stat.isFile()) return fail();
    res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Content-Length':stat.size,
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache'});
    if (req.method==='HEAD') return res.end();
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
}

function createRoomServer({publicUrl,iceServers=[]}={}) {
  const server = http.createServer(files);
  const rooms = new Map();
  const sockets = new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:false});
  const send = (peer,data) => {
    if (peer?.readyState!==WebSocket.OPEN) return;
    if (peer.bufferedAmount>1048576) return peer.terminate();
    peer.send(JSON.stringify(data));
  };
  const timer = setInterval(()=>{
    for (const ws of sockets.clients) {
      if (!ws.alive || !ws.room && Date.now()-ws.start>15000) ws.terminate();
      else { ws.alive=false; ws.ping(); }
    }
  },15000);
  timer.unref();
  server.on('close',()=>clearInterval(timer));
  server.dropPeers = () => { for (const client of sockets.clients) client.terminate(); };
  server.on('upgrade',(req,socket,head)=>{
    const origin = req.headers.origin;
    const local = ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(socket.remoteAddress);
    const same = ['http://','https://'].some(prefix=>origin===prefix+req.headers.host);
    if (req.url!=='/room' || !(same || origin==='null' && local) || sockets.clients.size>=512) return socket.destroy();
    sockets.handleUpgrade(req,socket,head,ws=>{
      ws.alive=true;
      ws.start=Date.now();
      ws.on('pong',()=>ws.alive=true);
      ws.on('error',()=>ws.terminate());
      ws.on('close',()=>{
        const room = ws.room;
        if (!room) return;
        if (ws===room.host) {
          room.host=null;
          for (const peer of room.players.values()) send(peer,{type:'away'});
        } else if (ws.id) {
          room.players.delete(ws.id);
          send(room.host,{type:'left',id:ws.id});
        }
        if (!room.host && !room.players.size) rooms.delete(room.id);
      });
      function join({key,id,instance,takeover}) {
        const host = key!==undefined;
        if (!/^[0-9a-f]{64}$/.test(host?key:id) || typeof (host?key:id)!=='string') return ws.close(1008);
        if (host) id=createHash('sha256').update(key).digest('hex');
        const room = rooms.get(id) || {id,host:null,players:new Map()};
        const windowId=typeof instance==='string' && /^[a-f0-9]{64}$/.test(instance)?instance:null;
        const resume=windowId && windowId===room.host?.instance;
        if (host && room.host && !resume && takeover!==true) return ws.close(4001,'busy');
        if (!host && room.players.size>=40) return ws.close(4002,'full');
        ws.room=room;
        rooms.set(id,room);
        if (host) {
          if (room.host) {
            room.host.retired=true;
            room.host.close(4003,'replaced');
          }
          ws.instance=windowId;
          room.host=ws;
          const invite = (publicUrl || (same ? origin : 'http://'+req.headers.host))+'/#room='+id;
          const code=qr(0,'M');
          code.addData(invite);
          code.make();
          send(ws,{type:'ready',invite,qr:code.createDataURL(4,16),iceServers});
          for (const player of room.players.values()) send(ws,{type:'peer',id:player.id});
        } else {
          ws.id=randomUUID();
          room.players.set(ws.id,ws);
          send(ws,{type:'ready',iceServers});
          send(room.host,{type:'peer',id:ws.id});
        }
      }
      let start=0, count=0;
      ws.on('message',(data,binary)=>{
        if (ws.retired) return;
        if (Date.now()-start>10000) { start=Date.now(); count=0; }
        if (binary || ++count>(ws.room?.host===ws ? 2048 : 128)) return ws.close(1008);
        try {
          const message=JSON.parse(data);
          const room=ws.room;
          if (!room) return join(message);
          const host=room.host===ws;
          if (message.type==='retry' && !host) return send(room.host,{type:'peer',id:ws.id});
          if (message.type!=='signal') return ws.close(1008);
          send(host?room.players.get(message.id):room.host,{type:'signal',id:host?'host':ws.id,signal:message.signal});
        } catch { ws.close(1008); }
      });
    });
  });
  return server;
}
module.exports = {createRoomServer};
if (require.main===module) {
  const lan=process.argv.includes('--lan');
  const port=Number(process.env.PORT || 8787);
  const ips=Object.values(os.networkInterfaces()).flat().filter(a=>!a.internal && a.family==='IPv4' &&
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a=>a.address);
  const address=ips.find(a=>a.startsWith('192.168.')) || ips[0];
  const site=process.env.PUBLIC_URL || 'http://'+(lan && address || '127.0.0.1')+':'+port;
  const base=new URL(site);
  if (!/^https?:$/.test(base.protocol) || site.length>512 || base.pathname!=='/') throw Error('PUBLIC_URL 请填写站点根地址');
  const iceServers=JSON.parse(process.env.ICE_SERVERS || '[]');
  if (!Array.isArray(iceServers)) throw Error('ICE_SERVERS 应为 JSON 数组');
  createRoomServer({publicUrl:base.origin,iceServers}).listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
    console.log('异锁之心 · 联机服务已开启\n主持人   http://127.0.0.1:'+port+'/\n玩家入口 '+base.origin+
      '/\n打开战役桌面，点左上角「联机房间」。按 Ctrl+C 关闭服务。');
  });
}

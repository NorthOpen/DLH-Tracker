import {DurableObject} from 'cloudflare:workers';
import qr from 'qrcode-generator';

const valid=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
const send=(ws,message)=>{
  if (ws?.readyState===WebSocket.OPEN) ws.send(JSON.stringify(message));
};
const iceDefault=[{urls:'stun:stun.cloudflare.com:3478'}];

export class SignalRoom extends DurableObject {
  fetch(request) {
    const protocol=request.headers.get('Sec-WebSocket-Protocol');
    if (!/^dlht\.[a-f0-9]{64}$/.test(protocol)) return new Response(null,{status:400});
    if (this.ctx.getWebSockets().length>=48) return new Response(null,{status:429});
    const [client,server]=Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({room:protocol.slice(5),origin:new URL(request.url).origin});
    return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':protocol}});
  }

  // 只从仍在线的 WebSocket 恢复路由，休眠唤醒后无需重建房间或重发战役数据。
  roster() {
    let host;
    const guests=new Map();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState!==WebSocket.OPEN) continue;
      const {id}=ws.deserializeAttachment();
      if (id==='host') host=ws;
      else if (id && id!=='retired') guests.set(id,ws);
    }
    return {host,guests};
  }
  async join(ws,session,{key,id,instance,takeover}) {
    const hosting=key!==undefined;
    if (hosting) {
      if (!valid(key)) return ws.close(1008);
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
      id=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    }
    if (ws.readyState!==WebSocket.OPEN) return;
    if (ws.deserializeAttachment().id || session.room!==id) return ws.close(1008);
    const {host,guests}=this.roster();
    if (hosting && host) {
      const resume=valid(instance) && host.deserializeAttachment().instance===instance;
      if (!resume && takeover!==true) return ws.close(4001,'busy');
    }
    if (!hosting && guests.size>=40) return ws.close(4002,'full');
    const local=['localhost','127.0.0.1'].includes(new URL(session.origin).hostname);
    const iceServers=this.env.ICE_SERVERS ? JSON.parse(this.env.ICE_SERVERS) : local ? [] : iceDefault;
    if (!Array.isArray(iceServers)) return ws.close(1011);
    const peer=hosting?'host':crypto.randomUUID();
    if (hosting && host) {
      // 旧连接的 close 可能晚于新主持上线，不能再从它转发信令或广播离线。
      host.serializeAttachment({id:'retired'});
      host.close(4003,'replaced');
    }
    ws.serializeAttachment({id:peer,instance:hosting && valid(instance)?instance:null,start:Date.now(),count:0});
    if (hosting) {
      const invite=session.origin+'/#room='+id;
      const code=qr(0,'M');
      code.addData(invite);
      code.make();
      send(ws,{type:'ready',invite,qr:code.createDataURL(4,16),iceServers});
      for (const guestId of guests.keys()) send(ws,{type:'peer',id:guestId});
    } else {
      send(ws,{type:'ready',iceServers});
      send(host,{type:'peer',id:peer});
    }
  }
  async webSocketMessage(ws,raw) {
    if (typeof raw!=='string' || raw.length>65536) return ws.close(1009);
    let msg;
    try { msg=JSON.parse(raw); } catch { return ws.close(1008); }
    if (!msg || typeof msg!=='object') return ws.close(1008);
    const session=ws.deserializeAttachment();
    if (session.id==='retired') return;
    if (!session.id) return this.join(ws,session,msg);
    const hosting=session.id==='host';
    if (Date.now()-session.start>10000) { session.start=Date.now(); session.count=0; }
    if (++session.count>(hosting?2048:128)) return ws.close(1008);
    ws.serializeAttachment(session);
    const {host,guests}=this.roster();
    if (msg.type==='retry' && !hosting) return send(host,{type:'peer',id:session.id});
    if (msg.type!=='signal') return ws.close(1008);
    const {candidate,description}=msg.signal || {};
    const signal=candidate?{candidate}:{description};
    if (!candidate && description?.type!==(hosting?'offer':'answer')) return ws.close(1008);
    send(hosting?guests.get(msg.id):host,{type:'signal',id:session.id,signal});
  }
  webSocketClose(ws) {
    const {id}=ws.deserializeAttachment();
    if (!id || id==='retired') return;
    const {host,guests}=this.roster();
    if (id==='host') {
      if (!host || host===ws) for (const peer of guests.values()) send(peer,{type:'away'});
    } else send(host,{type:'left',id});
  }
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
}

export default {fetch:()=>new Response(null,{status:404})};

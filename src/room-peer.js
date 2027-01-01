// 单个信令连接，主持人与每位玩家各有一条有序可靠的数据通道。
function connectRoom({key,id,instance,takeover=false,signalStatus,opened,closed,received}) {
  const host=!!key;
  const peers=new Map();
  let socket, retry, stopped=false, iceServers=[];
  const relay=data=>{
    if (socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify(data));
  };
  function drop(peer,again=false) {
    if (!peer || peers.get(peer.id)!==peer) return;
    peers.delete(peer.id);
    clearTimeout(peer.timer);
    peer.pc.close();
    closed(peer);
    if (again && !host) {
      signalStatus('waiting');
      clearTimeout(retry);
      retry=setTimeout(()=>relay({type:'retry'}),1800);
    }
  }
  function create(id) {
    drop(peers.get(id));
    const pc = new RTCPeerConnection({iceServers});
    const peer = {pc,id,incoming:Promise.resolve(),outgoing:Promise.resolve()};
    peers.set(id,peer);
    const signal = payload=>relay({type:'signal',id,signal:payload});
    const fail = ()=>drop(peer,true);
    peer.timer=setTimeout(fail,22000);
    pc.onconnectionstatechange=()=>{
      if (['failed','closed'].includes(pc.connectionState)) fail();
      if (pc.connectionState==='disconnected') {
        clearTimeout(peer.timer);
        peer.timer=setTimeout(fail,4500);
      }
      if (pc.connectionState==='connected') clearTimeout(peer.timer);
    };
    pc.onicecandidate=e=>{ if (e.candidate) signal({candidate:e.candidate}); };
    function bind(channel) {
      if (peer.channel || channel.label!=='dlht-1') return fail();
      peer.channel=channel;
      channel.binaryType='arraybuffer';
      channel.bufferedAmountLowThreshold=128*1024;
      channel.onclose=channel.onerror=fail;
      channel.onopen=()=>{
        clearTimeout(peer.timer);
        opened(peer);
      };
      // 分片和背压避免较大的角色立绘挤满发送缓冲区。
      const encoder=new TextEncoder(), decoder=new TextDecoder();
      let size=0, parts=[], queued=0;
      peer.send=data=>{
        if (channel.readyState!=='open') return;
        const bytes=encoder.encode(JSON.stringify(data));
        queued+=bytes.length;
        if (queued>64*1024*1024) return fail();
        peer.outgoing=peer.outgoing.then(async()=>{
          for (let off=0;off<bytes.length;off+=16384) {
            if (channel.bufferedAmount>524288) await new Promise((resolve,reject)=>{
              channel.onbufferedamountlow=()=>{
                channel.removeEventListener('close',reject);
                resolve();
              };
              channel.addEventListener('close',reject,{once:true});
            });
            channel.send(bytes.subarray(off,off+16384));
          }
          channel.send('.');
          queued-=bytes.length;
        }).catch(fail);
      };
      channel.onmessage=({data})=>{
        if (peers.get(id)!==peer) return;
        try {
          if (data==='.') {
            const payload=JSON.parse(parts.join('')+decoder.decode());
            size=0;
            parts=[];
            received(peer,payload);
          } else {
            if (!(data instanceof ArrayBuffer) || !data.byteLength || parts.length>8192) return fail();
            size+=data.byteLength;
            if (size>(host?4:64)*1024*1024) return fail();
            parts.push(decoder.decode(data,{stream:true}));
          }
        } catch { fail(); }
      };
    }
    if (host) {
      bind(pc.createDataChannel('dlht-1'));
      pc.setLocalDescription().then(()=>signal({description:pc.localDescription})).catch(fail);
    } else pc.ondatachannel=e=>bind(e.channel);
    peer.accept=({candidate,description})=>{
      peer.incoming=peer.incoming.then(async()=>{
        if (candidate) return pc.addIceCandidate(candidate);
        if (description?.type!==(host?'answer':'offer')) throw Error();
        await pc.setRemoteDescription(description);
        if (!host) {
          await pc.setLocalDescription();
          signal({description:pc.localDescription});
        }
      }).catch(fail);
    };
    return peer;
  }
  // Pages 在升级 WebSocket 时按公开房间号路由，主持凭据仅走连接后的首帧。
  async function roomProtocol() {
    if (location.protocol==='file:' || !crypto.subtle) return;
    if (!host) return 'dlht.'+id;
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
    return 'dlht.'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  }
  const protocol=roomProtocol();
  async function listen() {
    const route=await protocol;
    if (stopped) return;
    const url=location.protocol==='file:'?'ws://127.0.0.1:8787/room':
      (location.protocol==='https:'?'wss://':'ws://')+location.host+'/room';
    const ws=socket=route?new WebSocket(url,route):new WebSocket(url);
    ws.onopen=()=>{
      if (stopped) return;
      relay(host?{key,instance,takeover}:{id});
      takeover=false;
    };
    ws.onmessage=e=>{
      if (stopped) return;
      try {
        const msg=JSON.parse(e.data);
        if (msg.type==='ready') {
          iceServers=msg.iceServers;
          signalStatus(host?'online':'waiting',msg);
        } else if (msg.type==='away') {
          clearTimeout(retry);
          drop(peers.get('host'));
          signalStatus('waiting');
        } else if (msg.type==='peer' && host) create(msg.id);
        else if (msg.type==='left') drop(peers.get(msg.id));
        else if (msg.type==='signal') {
          if (!host && msg.signal?.description?.type==='offer') {
            clearTimeout(retry);
            create('host');
          }
          peers.get(msg.id)?.accept(msg.signal);
        }
      } catch { ws.close(); }
    };
    ws.onclose=e=>{
      for (const peer of peers.values()) drop(peer);
      if (stopped) return;
      clearTimeout(retry);
      if (host && (e.code===4001 || e.code===4003)) return signalStatus('busy');
      signalStatus(e.code===4002?'full':'offline');
      retry=setTimeout(listen,3500);
    };
  }
  listen();
  return ()=>{
    stopped=true;
    clearTimeout(retry);
    for (const peer of peers.values()) drop(peer);
    socket?.close();
  };
}

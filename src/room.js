function campaignRoom({table,save,change,useBoon,display,links,toast,busy,editingSheet}) {
  const {valid,token,text,character,equal,values}=RoomState;
  const id=location.hash.startsWith('#room=') ? location.hash.slice(6) : '';
  const guest=location.hash.startsWith('#room=');
  const initialHash=location.hash;
  window.addEventListener('hashchange',()=>{
    if (location.hash!==initialHash && (guest || location.hash.startsWith('#room='))) location.reload();
  });
  const identityKey='dlht.seat.'+id;
  const peers=new Set();
  const state={guest,status:'idle',peers,update:()=>{},mine:null};
  let stop, owner, latest, view, cache, user, channel, handKey, syncing=false, writing=false;
  const resumeKey='dlht.host.reload';
  let instance;
  if (!guest) {
    // 仅在离开页面时交接窗口标识，复制一个正在主持的标签页不会复制接管权。
    try {
      const previous=sessionStorage.getItem(resumeKey);
      sessionStorage.removeItem(resumeKey);
      if (valid(previous) && performance.getEntriesByType('navigation')[0]?.type==='reload') instance=previous;
    } catch { /* 临时存储不可用时仍可用主持凭据手动接管。 */ }
    instance??=token();
    window.addEventListener('pagehide',()=>{
      if (!owner || state.status==='busy') return;
      try { sessionStorage.setItem(resumeKey,instance); } catch {}
      stop?.();
    });
    window.addEventListener('pageshow',e=>{
      if (e.persisted && owner && state.status!=='busy') startHost();
    });
  }
  function status(value,info) {
    if (info?.invite) {
      state.invite=info.invite;
      state.qr=info.qr;
    }
    state.status=value;
    state.update();
  }
  function startHost(takeover=false) {
    stop?.();
    status('starting');
    stop=connectRoom({key:owner,instance,takeover,signalStatus:status,
      opened:peer=>peers.add(peer),
      closed:peer=>{ peers.delete(peer); state.update(); },
      received:hostReceive});
  }
  state.takeover=()=>{
    if (!guest && owner && table().room?.key===owner && state.status==='busy') startHost(true);
  };
  function initHost(snapshot,effect,remote=false) {
    if (guest) return;
    const room=snapshot.room;
    if (owner && owner!==room?.key) {
      owner=null;
      latest=view=null;
      stop?.();
      state.invite=state.qr=null;
      status('idle');
    }
    if (!room || !valid(room.key)) return;
    const previousKey=handKey;
    if (!latest || !equal(latest.hand,snapshot.hand)) handKey=token();
    latest=snapshot;
    view=RoomState.project(snapshot);
    if (!owner) {
      owner=room.key;
      if (remote) status('busy');
      else startHost();
    } else {
      // 成功落盘后统一定时。播放回调和时间都不写进战役。
      const event=effect?.play ? {index:effect.index,by:effect.by,from:previousKey,at:Date.now()+200} : effect;
      for (const peer of peers) if (peer.token) publish(peer,event);
      effect?.play?.(event.at);
      state.update();
    }
  }
  function publish(peer,effect) {
    const member=latest.room.members.find(m=>m.token===peer.token);
    if (!member) {
      if (peer.sent) {
        peer.sent=null;
        peer.send({type:'removed'});
      } else if (!peer.identified) {
        peer.identified=true;
        peer.send({type:'identify'});
      }
      return;
    }
    peer.request=null;
    if (!peer.sent) effect=undefined;
    const used=peer.castSync ? effect?.index : undefined;
    peer.send({type:'table',name:latest.room.name,view:RoomState.pack(view,peer.sent,used),
      mine:member.seat, binding:member.binding,lastRoll:member.lastRoll,handKey,now:Date.now(),effect});
    peer.sent=view;
  }
  function hostReceive(peer,msg) {
    const deny=message=>peer.send({type:'error',message,rollId:msg.type==='roll' && valid(msg.id)?msg.id:undefined});
    if (!msg || !owner || table().room?.key!==owner) return;
    if (!peer.token) {
      if (msg.type!=='hello' || !valid(msg.token)) return peer.pc.close();
      peer.token=msg.token;
      peer.castSync=msg.castSync===true;
      if (peer.castSync) peer.send({type:'clock',now:Date.now()});
      publish(peer);
      state.update();
      return;
    }
    if (msg.type==='clock' && peer.castSync) return peer.send({type:'clock',now:Date.now()});
    const t=table();
    const member=t.room.members.find(m=>m.token===peer.token);
    if (!member) {
      if (msg.type!=='apply' || !text(msg.name)) return;
      const request={name:msg.name.trim()};
      if (msg.player) {
        try { request.player=character(msg.player); }
        catch { return deny('车卡不符合要求'); }
        if (!valid(msg.binding)) return;
        request.binding=msg.binding;
      }
      peer.request=request;
      peer.send({type:'pending'});
      state.update();
      toast(request.name+' 申请加入战役');
      return;
    }
    const actor=t.players.slice(0,t.playerCount).find(p=>p.seat===member.seat);
    if (!actor || msg.seat!==member.seat || !peer.sent || actor.link) return deny('角色暂不可操作');
    if (actor.combatState && ['move','use','stat','roll'].includes(msg.type))
      return deny(actor.combatState+'，无法移动或行动');
    if (msg.type==='use') {
      const item=t.hand[msg.index];
      if (!Number.isInteger(msg.index) || !item || msg.handKey!==handKey || !equal(t.hand,latest.hand))
        return deny('恩惠已变化，请重新确认');
      useBoon(msg.index,actor.name);
      return;
    }
    if (busy()) return deny('主持人正在编辑角色，请稍后再试');
    if (msg.type==='roll') {
      if (!valid(msg.id) || !RollRules.valid(msg.roll,false)) return deny('掷骰数据无效');
      if (msg.id===member.lastRoll) {
        if (latest.room.members.some(m=>m.token===peer.token && m.lastRoll===msg.id)) publish(peer);
        return;
      }
      if (!t.diceEnabled || msg.previous!==member.lastRoll) return deny('掷骰设置或座位已变化');
      if (msg.roll.cost && (!member.binding || msg.binding!==member.binding || actor.values[3][0]<msg.roll.cost))
        return deny('请核对车卡关联与剩余希望');
      const outcome=RollRules.settlement(t,actor,msg.roll);
      change(()=>{
        member.lastRoll=msg.id;
        outcome.apply();
      },outcome.message,'scene',outcome.notice);
    } else if (msg.type==='move') {
      if (Campaign.restrained(actor)) return deny('束缚中，无法移动');
      if (!t.battle || !Number.isInteger(msg.cell) || Math.abs(msg.cell)>Campaign.fieldRadius)
        return deny('战场位置无效');
      if (actor.battlePos !== msg.cell) change(()=>{ actor.battlePos=msg.cell; },'','range');
    } else if (msg.type==='stat') {
      if (!Number.isInteger(msg.index) || ![-1,1].includes(msg.delta)) return;
      const pair=actor.values[msg.index];
      if (!pair || pair[0]+msg.delta<0 || pair[0]+msg.delta>pair[1]) return deny('资源已达边界');
      change(()=>{ pair[0]+=msg.delta; },'','scene');
    } else if (msg.type==='sheet') {
      if (!equal(actor.values,msg.before)) return deny('桌面资源已经变化，请重新核对车卡');
      if (!values(msg.values) || !valid(msg.binding)) return;
      if (msg.player) {
        let next;
        try { next=character(msg.player); } catch { return deny('车卡不符合要求'); }
        change(()=>{
          Object.assign(actor,next,{x:50,y:50,zoom:100,fit:false});
          member.binding=msg.binding;
        },actor.name+' 已关联车卡','scene');
      } else if (member.binding===msg.binding) {
        change(()=>{ actor.values=msg.values; },'','scene');
      }
    }
  }
  state.create=name=>{
    if (guest || table().room || !text(name)) return;
    table().room={key:token(),name:name.trim(),members:[]};
    save();
  };
  state.end=()=>{
    delete table().room;
    save();
  };
  state.admit=(peer,choice)=>{
    const t=table(),request=peer.request;
    if (!peers.has(peer) || !request || t.room.members.some(m=>m.token===peer.token)) return;
    let actor;
    if (choice==='new') {
      if (t.playerCount>=32) throw Error('出场人数已满');
      actor=Campaign.actor(false,t.playerCount);
      Object.assign(actor,request.player || {name:request.name});
      t.players.splice(t.playerCount++,0,actor);
    } else {
      actor=t.players[Number(choice)];
      if (request.player || !actor || actor.link || Number(choice)>=t.playerCount ||
          t.room.members.some(m=>m.seat===actor.seat)) throw Error('请选择空闲的出场角色');
    }
    actor.seat=token();
    t.room.members.push({seat:actor.seat,token:peer.token,name:request.name,binding:request.binding});
    save();
  };
  state.remove=member=>{
    const t=table();
    t.room.members=t.room.members.filter(m=>m.token!==member.token);
    save();
  };

  function remember() {
    localStorage.setItem(identityKey,JSON.stringify(user));
    state.user=user;
  }
  async function initGuest() {
    if (!valid(id)) return status('invalid');
    try {
      user=JSON.parse(localStorage.getItem(identityKey)) || {};
      if (!valid(user.token)) user={token:token()};
      remember();
    } catch { return status('storage'); }
    cache=RoomState.cache(id);
    try {
      const last=await cache();
      if (last?.token===user.token) render(last,false);
    } catch { toast('未能读取上次的房间快照'); }
    status('starting');
    stop=connectRoom({id,signalStatus:status,
      opened:peer=>{
        channel=peer;
        peer.ping=Date.now();
        peer.send({type:'hello',token:user.token,castSync:true});
      },
      closed:peer=>{
        clearTimeout(peer.clockTimer);
        channel=null;
        status('waiting');
      },
      received:guestReceive});
  }
  function render(msg,live,effect) {
    const next=RoomState.read(msg.view,msg.mine);
    const prev=table();
    state.name=msg.name;
    state.mine=msg.mine;
    state.binding=msg.binding;
    state.lastRoll=msg.lastRoll;
    state.timeOffset=channel?.offset ?? msg.now-Date.now();
    const play=live && channel.last && (!effect?.from || effect.from===handKey);
    handKey=msg.handKey;
    if (live) state.status='online';
    display(next,prev,play?effect:null);
    state.update();
  }
  function guestReceive(peer,msg) {
    if (channel!==peer) return;
    switch(msg.type) {
      case 'clock': {
        const now=Date.now(), rtt=now-peer.ping;
        if (Number.isFinite(msg.now) && rtt>=0 && rtt<1500)
          state.timeOffset=peer.offset=msg.now-now+rtt/2;
        clearTimeout(peer.clockTimer);
        peer.clockTimer=setTimeout(()=>{
          peer.ping=Date.now();
          peer.send({type:'clock'});
        },30000);
        break;
      }
      case 'identify':
        if (state.mine) {
          state.mine=null;
          delete user.link;
          remember();
          cache({empty:true}).catch(()=>{});
        }
        if (user.application) {
          status('pending');
          apply(user.application.name,user.application.sheet).catch(error=>{
            status('identify');
            toast(error.message);
          });
        } else status('identify');
        break;
      case 'pending': status('pending'); break;
      case 'removed':
        delete user.application;
        delete user.link;
        remember();
        state.mine=null;
        cache({empty:true}).catch(()=>{});
        status('removed');
        break;
      case 'error':
        if (msg.rollId) state.rollError?.(msg.rollId,msg.message);
        else toast(msg.message);
        break;
      case 'table': {
        if (peer.last && Number.isInteger(msg.effect?.index) && msg.handKey===handKey) return;
        msg.view=RoomState.unpack(msg.view,peer.last);
        const effect=msg.effect;
        delete msg.effect;
        const first=state.status!=='online';
        delete user.application;
        if (user.proposed?.binding===msg.binding && msg.binding) {
          user.link={...user.proposed,seat:msg.mine};
          delete user.proposed;
        }
        remember();
        render(msg,true,effect);
        peer.last=msg.view;
        cache({...msg,token:user.token}).catch(()=>toast('快照未保存，请检查浏览器空间'));
        syncLocal();
        if (first) toast('已入座 · '+msg.name);
        break;
      }
    }
  }
  function proposal(p) {
    const player=character(p);
    user.proposed={id:p.link.id,name:p.link.name,binding:token(),last:p.values};
    return {player,binding:user.proposed.binding};
  }
  state.listCards=()=>links.request('list');
  state.readCard=async id=>{
    if (typeof id!=='string' || !id) throw Error('请选择本团使用的人物卡');
    const p=await links.read(id);
    character(p);
    return p;
  };
  // 车卡器有延迟自动保存。先走存档桥的串行写入队列，确认本机已落盘再发布。
  async function commitSheet(p) {
    const reply=await links.request('sync',{id:p.link.id});
    if (!reply.ok || reply.id!==p.link.id) throw Error('车卡尚未保存');
  }
  async function apply(name,sheet) {
    if (!text(name)) throw Error('请填写称呼');
    const data={type:'apply',name};
    if (sheet!==false && sheet!=null) {
      const p=await state.readCard(sheet);
      await commitSheet(p);
      Object.assign(data,proposal(p));
    } else {
      delete user.proposed;
    }
    user.name=name;
    user.application={name,sheet};
    remember();
    if (!channel) throw Error('联机中断，恢复后将自动申请入座');
    channel.send(data);
  }
  state.apply=apply;
  state.own=()=>state.mine && table()?.players.find(p=>p.seat===state.mine);
  state.canPlay=()=>state.status==='online' && !!state.own();
  state.canAct=()=>state.canPlay() && !state.own().combatState;
  state.send=msg=>{
    if (!state.canPlay()) return toast('当前桌面只读');
    channel.send({...msg,seat:state.mine,handKey});
  };
  state.bind=async id=>{
    if (!state.canPlay()) throw Error('请先入座');
    const before=state.own().values;
    const p=await state.readCard(id);
    if (!confirm('本团改用「'+p.name+' · '+p.link.name+'」？姓名、立绘和资源将同步至桌面，资源变化会写回这份存档。')) return;
    await commitSheet(p);
    const data=proposal(p);
    remember();
    state.send({type:'sheet',before,values:p.values,...data});
  };
  state.unbind=()=>{
    delete user.link;
    delete user.proposed;
    remember();
    state.update();
  };
  // 只向本机明确选择的车卡写回资源，凭据、笔记和车卡存档 ID 都不发送给主持人。
  const bound=()=>state.canPlay() && user.link && user.link.seat===state.mine &&
    user.link.binding===state.binding && user.link;
  state.bound=bound;
  async function syncLocal() {
    const link=bound();
    if (!link || writing || syncing || editingSheet()) return;
    const next=state.own().values;
    if (equal(next,link.last)) return;
    writing=true;
    try {
      const current=await links.read(link.id);
      if (link!==bound() || editingSheet()) return;
      if (!equal(current.values,next)) {
        if (!equal(current.values,link.last)) throw Error('本机车卡也有更新，请在联机房间核对后重新关联');
        const reply=await links.request('sync',{id:link.id,values:next});
        if (!reply.ok || reply.id!==link.id) throw Error('车卡尚未保存');
      }
      link.last=next;
      remember();
    } catch (error) { toast(error.message); return; }
    finally { writing=false; }
    syncLocal();
  }
  state.fromSheet=async()=>{
    const link=bound();
    if (!link || writing || syncing) return;
    syncing=true;
    try {
      const p=await links.read(link.id);
      if (link!==bound()) return;
      if (!equal(p.values,link.last)) {
        if (!equal(state.own().values,link.last)) throw Error('桌面和车卡均有更新，请核对后重新关联');
        await commitSheet(p);
        if (link!==bound()) return;
        state.send({type:'sheet',binding:link.binding,before:link.last,values:p.values});
      }
    } catch (error) { toast(error.message); }
    finally { syncing=false; syncLocal(); }
  };
  state.initGuest=initGuest;
  state.committed=initHost;
  state.synced=snapshot=>initHost(snapshot,undefined,true);
  state.failed=()=>{
    if (owner) {
      stop?.();
      owner=null;
      status('storage');
    }
  };
  return state;
}

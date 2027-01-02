const RoomState = (() => {
  const token = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  const valid = id => typeof id==='string' && /^[a-f0-9]{64}$/.test(id);
  const pick = (value,keys) => Object.fromEntries(keys.map(k=>[k,value[k]]));
  const portrait = p => pick(p,['name','art','x','y','zoom','fit','battlePos','conditions','combatState']);
  const equal = (a,b) => JSON.stringify(a)===JSON.stringify(b);
  const text = str => typeof str==='string' && !!str.trim() && str.length<=36;
  function checkBackup(t) {
    const r=t.room;
    const fail=()=>{ throw Error('房间备份无效'); };
    if (!r || !valid(r.key) || !text(r.name) || !Array.isArray(r.members)) fail();
    const seats=new Set(), identities=new Set();
    for (const p of t.players) if (p.seat!==undefined) {
      if (!valid(p.seat) || seats.has(p.seat)) fail();
      seats.add(p.seat);
    }
    for (const m of r.members) {
      if (!text(m.name) || !seats.delete(m.seat) || !valid(m.token) || identities.has(m.token) ||
          m.binding!==undefined && !valid(m.binding) || m.lastRoll!==undefined && !valid(m.lastRoll)) fail();
      identities.add(m.token);
    }
  }
  function values(rows) {
    return Array.isArray(rows) && rows.length===4 && rows.every((row,i)=>Array.isArray(row) && row.length===2 &&
      row.every(Number.isInteger) && row[0]>=0 && row[0]<=row[1] && row[1]>=Campaign.minLimit(false,i) &&
      row[1]<=Campaign.maxLimit({link:true},i));
  }
  function character(p) {
    if (!text(p?.name) || !values(p.values) || typeof p.art!=='string' || p.art.length>3500000 ||
        p.art && !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(p.art))
      throw Error('请检查车卡数值和立绘大小');
    return {name:p.name,art:p.art,values:p.values};
  }
  // 敌人只公开出场立绘、站位、状态和生命，其他资源、特性与候补留在主持端。
  function project(t) {
    return {
      heat:t.heat, battle:t.battle, diceEnabled:t.diceEnabled, fear:t.fear,
      players:t.players.slice(0,t.playerCount).map(p=>({...portrait(p),values:p.values,seat:p.seat})),
      enemies:t.battle?t.enemies.slice(0,t.enemyCount).map(p=>({...portrait(p),hp:[...p.values[0]]})):[],
      environments:t.environments.map(c=>pick(c,['name','description'])),
      relations:t.relations.map(r=>pick(r,['name','icon','value','limit','hostile'])),
      clocks:t.clocks.map(c=>pick(c,['name','timed','end','left','total','marks','raise','completed'])),
      hand:t.hand.map(({card,count})=>({card,count}))
    };
  }
  function read(view,mine) {
    const t=Campaign.fresh();
    t.players=view.players.map(p=>({...portrait(p),values:p.values,seat:p.seat}));
    t.playerCount=t.players.length;
    t.selected=Math.max(0,t.players.findIndex(p=>p.seat===mine));
    t.battle=view.battle;
    if (view.battle) {
      t.enemies=view.enemies.map(p=>{
        const values=Campaign.actor(true,0).values;
        const hasHealth=Array.isArray(p.hp) && p.hp.length===2;
        if (hasHealth) values[0]=p.hp;
        return {...portrait(p),values,hasHealth};
      });
      t.enemyCount=t.enemies.length;
    }
    Object.assign(t,pick(view,['heat','relations','clocks','hand','diceEnabled','fear']));
    Campaign.validated(t);
    t.environments=view.environments.map(c=>({name:String(c.name),description:String(c.description || '')}));
    return t;
  }
  function spend(hand,index) {
    const next=hand.slice(), item=next[index];
    if (item.count===1) next.splice(index,1);
    else next[index]={card:item.card,count:item.count-1};
    return next;
  }
  // 同一条有序通道内复用上一帧的立绘和手牌，出牌时只传扣减的位置。
  function pack(view,last,used) {
    if (!last) return view;
    const next={...view};
    for (const side of ['players','enemies']) next[side]=view[side].map((p,i)=>
      p.art && p.art===last[side][i]?.art ? {...p,art:null} : p);
    if (Number.isInteger(used) && last.hand[used] && equal(view.hand,spend(last.hand,used))) next.hand={used};
    else if (equal(view.hand,last.hand)) next.hand=null;
    return next;
  }
  function unpack(view,last) {
    for (const side of ['players','enemies']) view[side].forEach((p,i)=>{
      if (p.art===null) p.art=last[side][i].art;
    });
    if (view.hand===null) view.hand=last.hand;
    else if (Number.isInteger(view.hand.used)) view.hand=spend(last.hand,view.hand.used);
    return view;
  }

  // 玩家缓存与本机主持战役使用不同数据库。缓存不能参与战役写入或计时结算。
  function cache(id) {
    const db=new Promise((resolve,reject)=>{
      const req=indexedDB.open('dlht-room-views',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('views');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    return async data=>{
      const connection=await db;
      return new Promise((resolve,reject)=>{
        const tx=connection.transaction('views',data?'readwrite':'readonly');
        const store=tx.objectStore('views');
        const req=data?store.put(data,id):store.get(id);
        tx.oncomplete=()=>resolve(req.result);
        tx.onabort=()=>reject(tx.error);
      });
    };
  }
  return {token,valid,values,character,text,equal,project,read,pack,unpack,cache,checkBackup};
})();

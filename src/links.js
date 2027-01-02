// 桌面拥有自己的持久化队列。只有写入战役成功，才将变动的资源和武器栏发给对应人物。
function connectSheets({ frame, load, players, save, status, toast }) {
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  const slots = Object.keys(Campaign.slotNames);
  const baseline = new WeakMap();
  const sending = new Set();
  const errors = new Map();
  const current = id => players().find(p => p.link?.id === id);
  async function request(type, data = {}) {
    await load();
    return new Promise((resolve,reject) => {
      const {port1,port2} = new MessageChannel();
      const timeout = setTimeout(() => {
        port1.close();
        reject(Error('未收到车卡器回复，请重新打开后再试'));
      },12000);
      port1.onmessage = ({data}) => {
        clearTimeout(timeout);
        port1.close();
        if (data?.error) reject(Error(data.error));
        else resolve(data);
      };
      frame.contentWindow.postMessage({type:'dlht:'+type, ...data},origin,[port2]);
    });
  }

  async function read(id) {
    const result = await request('read',{id});
    if (!result.id || id && result.id !== id) throw Error('对应车卡存档不存在');
    const player = Campaign.sheetPlayer(result.player);
    player.link = {id:result.id,name:result.saveName || player.name};
    if (player.values.some(([,max],i)=>max>Campaign.maxLimit(player,i))) throw Error('请先在车卡器检查资源上限');
    return player;
  }
  function bind(player,sheet) {
    Object.assign(player,sheet,{battlePos:player.battlePos});
    // 主持人撤销时会重建人物行，同一次绑定沿用同一个 link。
    baseline.set(player.link,structuredClone(sheet));
  }

  // 用存档 ID 关联，排列位置、候补和同名角色均不影响归属。重试只发送尚未写入的字段。
  function track(before) {
    for (const p of players()) {
      if (!p.link) continue;
      const old = baseline.get(p.link) || before.find(person=>person.link?.id === p.link.id);
      baseline.delete(p.link);
      delete p.link.dirty;
      if (!old) continue;
      const stats = new Set(old.link.dirty?.stats);
      const weapons = new Set(old.link.dirty?.slots);
      for (const [i,v] of p.values.entries()) {
        if (v[0] !== old.values[i][0] || v[1] !== old.values[i][1]) stats.add(i);
      }
      for (const key of slots) {
        if (JSON.stringify(p.weapons?.[key]) !== JSON.stringify(old.weapons?.[key])) weapons.add(key);
      }
      if (stats.size || weapons.size) p.link.dirty = {stats:[...stats],slots:[...weapons]};
    }
  }
  function payload(p) {
    const dirty = p?.link?.dirty;
    if (!dirty) return;
    const patch = {id:p.link.id};
    if (dirty.stats.length) patch.values = p.values.map((v,i)=>dirty.stats.includes(i) ? v : null);
    if (dirty.slots.length) patch.weapons = Object.fromEntries(dirty.slots.map(k=>[k,p.weapons[k]]));
    return patch;
  }
  const matches = patch => JSON.stringify(patch) === JSON.stringify(payload(current(patch.id)));
  const latest = new Map();
  async function flush(id) {
    if (sending.has(id)) return;
    sending.add(id);
    try {
      while (latest.has(id)) {
        const patch = latest.get(id);
        latest.delete(id);
        if (!matches(patch)) continue;
        try {
          const reply = await request('sync',patch);
          if (!reply.ok || reply.id !== id) throw Error('车卡器没有确认保存');
          errors.delete(id);
          if (!matches(patch)) continue;
          delete current(id).link.dirty;
          save();
        } catch (error) {
          if (!matches(patch)) continue;
          errors.set(id,error.message);
          toast(current(id).name + ' · 未同步到车卡，点击人物框提示重试');
          latest.delete(id);
        }
      }
    } finally {
      sending.delete(id);
      status();
    }
  }
  function commit(snapshot) {
    for (const p of snapshot.players) {
      const patch = payload(p);
      if (!patch) continue;
      latest.set(patch.id,patch);
      flush(patch.id);
    }
  }
  function retry(p) {
    if (!p.link?.dirty) return;
    errors.delete(p.link.id);
    status();
    save(commit);
  }
  return {request,read,bind,track,commit,retry,errors};
}

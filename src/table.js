/* 战役状态与持久化。立绘、桌面与原卡库分开，避免挤占 localStorage。 */
const Campaign = (() => {
  const heatNames = ['', '隐匿', '瞩目', '盘查', '侦办', '拘捕', '肃清'];
  const classic = ['anchor','eye','temple','badge','crown','moon','skull','swords','flame','heart','shield'];
  const titles = ['码头','秘社','神殿','警局','王冠','新月','骷髅','武装','烈焰','爱心','盾徽'];
  const emblemGroups = [['纹章',classic.map((key,i) => [key,titles[i]])], ...window.__DESK_ART__.groups];
  const emblems = emblemGroups.flatMap(([,group]) => group.map(([key]) => key));
  const ratings = [
    ['heart', '生命', '#ff7668'], ['shield', '护甲', '#83dadd'],
    ['stress', '压力', '#d8acf6'], ['hope', '希望', '#ffd575']
  ];
  const sampleCards = [
    ['weapon','幽灵子弹','haunting_shot','Phantom Shot',2,'能力','远程攻击命中时，让子弹穿过目标的影子。\n\n选取目标近距离内的另一名敌人，对其造成 **1d8** 点魔法伤害。'],
    ['spirit','回响碎片','echo_shard','Echo Shard',2,'瞬间','当你或近距离内的盟友进行一次行动掷骰后，可以重掷其中的一枚二元骰。\n\n你必须接受新结果。'],
    ['vitality','治疗仪式','healing_rite','Healing Rite',1,'法术','你唤来一道温暖的玄冥微光。选择你自己或近距离内的一名盟友，恢复 **1d4 点生命**。'],
    ['spirit','以太转移','ethereal_shift','Ethereal Shift',3,'瞬间','当你即将遭受伤害时，短暂遁入灵界。\n\n本次伤害降低一个等级，然后移动到近距离内一处你能看见的空地。'],
    ['vitality','神圣屏障','divine_barrier','Divine Barrier',1,'法术','为一名近距离内的盟友展开屏障。\n\n该盟友在本场景中下一次受到伤害时，可免费抵消 **1 点生命损失**。']
  ].map(([theme,title,slug,dlhEn,dlhTier,dlhKind,dlhBody]) => ({
    ...window.__DL__.defaultState(), id: 'example-' + slug, mode: 'dlh', title, theme, dlhTier, dlhEn,
    dlhKind, dlhTags:'异锁｜' + dlhKind, dlhBody, codename:'', iconSrc: 'p_' + theme + '_' + slug
  }));
  const names = ['薇拉·凯恩','马洛','艾琳','老车','丧钟先生','黑纱夫人'];
  function actor(enemy, n, demo = false) {
    const index = (n + (enemy ? 4 : 0)) % names.length;
    const name = demo ? names[index] : (enemy ? '敌人 ' : '代行者 ') + (n + 1);
    const values = enemy ? [[8,8],[2,2],[0,5],[4,12]] : [[6,6],[3,3],[0,6],[2,6]];
    if (demo && !enemy) {
      values[0] = [[6,6],[7,8],[4,5],[8,9]][n];
      values[1][0] = [3,2,1,3][n];
      values[2][0] = [2,1,4,0][n];
      values[3][0] = [4,3,2,5][n];
    }
    return {name, art:'', x:50, y:50, zoom:100, values};
  }
  // 同一张卡的不同修订仍是不同的恩惠。忽略备份中对象键的排列顺序。
  const cardKey = card => JSON.stringify(card, (_,v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v);
  function grant(hand, card, count) {
    if (!Number.isSafeInteger(count) || count < 1) throw Error('恩惠次数无效');
    const key = cardKey(card);
    const index = hand.findIndex(h => h.card.id === card.id && cardKey(h.card) === key);
    if (index < 0) return hand.push({card,count}) - 1;
    const total = hand[index].count + count;
    if (!Number.isSafeInteger(total)) throw Error('恩惠次数超出范围');
    hand[index].count = total;
    return index;
  }
  function upgrade(data) {
    if (!data.players && data.player && data.enemy) {
      const {player,enemy,hand,...rest} = data;
      data = {...rest, hand, players:[player], enemies:[enemy],
        playerCount:1, enemyCount:1, selected:0};
    }
    // 包含候补玩家。迁移后移除个人字段，再次读取不会重复计数。
    if (data.hand === undefined) {
      data.hand = [];
      for (const player of data.players) {
        if (!Array.isArray(player.hand)) throw Error('旧存档中的玩家恩惠无效');
        for (const h of player.hand) grant(data.hand,h.card,h.count);
      }
    }
    for (const person of [...data.players,...data.enemies]) {
      delete person.preset;
      delete person.hand;
    }
    // 旧的剧情钟存储剩余格数，实时钟仍存储剩余秒数。
    for (const c of data.clocks) {
      if (!c.timed && c.marks === undefined && Number.isInteger(c.left)) {
        c.marks = c.total - c.left;
        delete c.left;
      }
    }
    data.squads ??= [];
    return data;
  }
  function fresh(demo = false) {
    return {
      hand:demo ? sampleCards.map((card,i) => ({card,count:[2,1,3,1,2][i]})) : [],
      squads:[], heat: demo ? 3 : 1, battle:false,
      playerCount:demo ? 4 : 1, enemyCount:1, selected:0,
      players:Array.from({length:demo ? 4 : 1}, (_,i) => actor(false,i,demo)),
      enemies:[actor(true,0,demo)],
      relations:demo ? [
        ['码头工会','anchor',2],['玄冥学会','eye',1],['费尔法克斯工业','temple',0],
        ['纽约警局','badge',-2],['金冠帮','crown',-1]
      ].map(([name,icon,value]) => ({name,icon,value,limit:3,hostile:false})) : [],
      clocks:demo ? [
        ['警局取证',4,2,true], ['幕后黑手',6,2,true], ['仪式降临',8,3,false]
      ].map(([name,total,marks,raise]) => ({name,total,marks,raise,timed:false,end:0})) : []
    };
  }
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const remaining = (clock, now = Date.now()) => clock.end ? clamp(Math.ceil((clock.end - now) / 1000),0,clock.total) : clock.left;
  function finish(table, index) {
    const [clock] = table.clocks.splice(index, 1);
    const up = clock.raise && table.heat < 6;
    if (up) table.heat++;
    return clock.name + ' 已结束' + (up ? ' · 热度 +1' : '');
  }

  function validated(value) {
    value = upgrade(value);
    const check = condition => { if (!condition) throw Error('备份中的桌面数据无效'); };
    const num = (v,a,b) => check(Number.isInteger(v) && v >= a && v <= b);
    const title = obj => check(typeof obj.name === 'string' && obj.name.trim());
    num(value.heat,1,6);
    check(typeof value.battle === 'boolean');
    for (const key of ['relations','clocks','players','enemies','squads','hand']) check(Array.isArray(value[key]));
    num(value.playerCount,1,value.players.length);
    num(value.enemyCount,1,value.enemies.length);
    num(value.selected,0,value.playerCount-1);
    for (const squad of value.squads) {
      title(squad);
      check(Array.isArray(squad.members) && squad.members.length > 0 && squad.members.length <= 32);
      check(new Set(squad.members).size === squad.members.length);
      for (const index of squad.members) num(index,0,value.enemies.length-1);
    }
    for (const h of value.hand) {
      num(h.count,1,Number.MAX_SAFE_INTEGER);
      h.card = window.__DL__.readCard(h.card);
    }
    for (const person of [...value.players,...value.enemies]) {
      title(person);
      check(!person.art || /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(person.art));
      num(person.x,0,100); num(person.y,0,100); num(person.zoom,100,250);
      check(person.values.length === 4);
      for (const [n,max] of person.values) { num(max,1,999); num(n,0,max); }
    }
    for (const r of value.relations) {
      title(r);
      check(emblems.includes(r.icon) && [3,5].includes(r.limit));
      num(r.value,-r.limit,r.limit);
    }
    for (const c of value.clocks) {
      title(c); num(c.total,1,c.timed ? 359999 : 60);
      if (c.timed) num(c.left,1,c.total);
      else num(c.marks,0,c.total-1);
      num(c.end,0,Number.MAX_SAFE_INTEGER);
      check(typeof c.timed === 'boolean' && (c.timed || c.end === 0));
    }
    return value;
  }

  // 带版本号的事务避免两个标签页同时结算同一个计时器。
  async function connect(onRemote, onError) {
    const db = await new Promise((resolve,reject) => {
      const req = indexedDB.open('deadlock-heart',1);
      req.onupgradeneeded = () => req.result.createObjectStore('campaign');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    let version = 0;
    const read = () => new Promise((resolve,reject) => {
      const req = db.transaction('campaign').objectStore('campaign').get('current');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const first = await read();
    version = first?.version || 0;
    // 若点击后立刻刷新，读写事务可能还没提交。只暂存本标签页未提交的最后一次操作。
    const recoveryKey = 'dlh.inflight.' + location.pathname;
    let latestWrite = null;
    window.addEventListener('pagehide', () => {
      if (!latestWrite) return;
      try { sessionStorage.setItem(recoveryKey,JSON.stringify({version,data:latestWrite})); }
      catch { /* 大型立绘可能超出临时存储配额，仍以 IndexedDB 已提交的数据为准。 */ }
    });
    const bus = typeof BroadcastChannel === 'function' ? new BroadcastChannel('dlh-desktop') : null;
    let pending = Promise.resolve(), generation = 0;
    function refresh() {
      pending = pending.then(async () => {
        const latest = await read();
        if (latest && latest.version > version) {
          latestWrite = null;
          generation++;
          version = latest.version;
          onRemote(upgrade(latest.data));
        }
      }).catch(onError);
    }
    if (bus) bus.onmessage = refresh;
    window.addEventListener('focus', refresh);
    function save(data) {
      const snapshot = structuredClone(data);
      latestWrite = snapshot;
      const localGeneration = generation;
      pending = pending.then(() => new Promise((resolve,reject) => {
        if (localGeneration !== generation) return resolve();
        const tx = db.transaction('campaign','readwrite');
        const store = tx.objectStore('campaign');
        const get = store.get('current');
        let conflict;
        get.onsuccess = () => {
          if ((get.result?.version || 0) !== version) {
            conflict = get.result;
            return;
          }
          store.put({version:version + 1, data:snapshot}, 'current');
        };
        tx.oncomplete = () => {
          if (latestWrite === snapshot || conflict) latestWrite = null;
          if (conflict) {
            generation++;
            version = conflict.version;
            onRemote(upgrade(conflict.data), true);
          } else {
            version++;
            bus?.postMessage(version);
          }
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      })).catch(onError);
    }
    let initial = first ? upgrade(first.data) : fresh(true);
    try {
      const raw = sessionStorage.getItem(recoveryKey);
      if (raw) {
        const recovery = JSON.parse(raw);
        sessionStorage.removeItem(recoveryKey);
        if (recovery.version === version) {
          initial = validated(recovery.data);
          save(initial);
        }
      }
    } catch { /* 临时存储不可用时仍可从数据库恢复。 */ }
    return {initial, save};
  }
  return {heatNames, emblemGroups, ratings, sampleCards, actor, grant, fresh, clamp, remaining, finish, validated, connect};
})();

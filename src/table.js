/* 战役状态与持久化。立绘、桌面与原卡库分开，避免挤占 localStorage。 */
const Campaign = (() => {
  const heatNames = ['', '隐匿', '瞩目', '盘查', '侦办', '拘捕', '肃清'];
  const fieldRadius = 4;
  const conditions = {
    ...window.__DL__.effects,
    隐藏:'当你处于所有敌人视线之外，且敌人不知道你的位置时，你获得隐藏状态。处于隐藏状态时，所有以你为目标的掷骰都具有劣势。一旦敌人移动到可以看到你的位置、你主动进入他们视线或者你进行攻击，你都将脱离隐藏状态。',
    束缚:'当你处于束缚状态时，你无法移动，直到该状态被解除为止。但你仍然可以在当前位置执行动作。',
    脆弱:'当你处于脆弱状态时，你在叙事中处于一个不利的位置。这可能意味着你被击倒、挣扎着保持平衡、被打了个措手不及、受到魔法虚弱效果影响，或是任何在当前场景中合情合理的情况。当一个生物处于脆弱状态时，玩家和游戏主持人应一同合作，叙述这一状态是如何发生的。当你处于脆弱状态时，所有以你为目标的掷骰都具有优势。'
  };
  const combatStates = {
    昏迷:'昏迷期间无法移动或行动，也不会成为攻击目标。盟友为你恢复 1 点或更多生命，或队伍完成长休后，你才会恢复意识。',
    死亡:'角色已经死亡，无法移动或行动。治疗和长休都不会使其苏醒。'
  };
  const restrained = person => !!person.conditions?.includes('束缚');
  const movementBlock = person => person.combatState || (restrained(person) ? '束缚' : '');
  const rangeBands = ['近战范围','邻近范围','近距离范围','远距离范围','极远范围'];
  const rangeBetween = (from,to) => rangeBands[Math.min(Math.abs(to-from),rangeBands.length-1)];
  const startCell = (enemy,index) => Math.min(index,fieldRadius) * (enemy ? 1 : -1) || 0;
  const classic = ['anchor','eye','temple','badge','crown','moon','skull','swords','flame','heart','shield'];
  const titles = ['码头','秘社','神殿','警局','王冠','新月','骷髅','武装','烈焰','爱心','盾徽'];
  const emblemGroups = [['纹章',classic.map((key,i) => [key,titles[i]])], ...window.__DESK_ART__.groups];
  const emblems = emblemGroups.flatMap(([,group]) => group.map(([key]) => key));
  const ratings = [
    ['heart', '生命', '#ff7668'], ['shield', '护甲', '#83dadd'],
    ['stress', '压力', '#d8acf6'], ['hope', '希望', '#ffd575']
  ];
  function actor(enemy, n, demo = false) {
    const name = (demo ? (enemy ? '示范敌人' : '示范人物') : (enemy ? '敌人 ' : '代行者 ')) + (n + 1);
    const values = enemy ? [[8,8],[2,2],[0,5],[4,12]] : [[6,6],[3,3],[0,6],[2,6]];
    if (demo && !enemy && n < 4) {
      values[0] = [[6,6],[7,8],[4,5],[8,9]][n];
      values[1][0] = [3,2,1,3][n];
      values[2][0] = [2,1,4,0][n];
      values[3][0] = [4,3,2,5][n];
    }
    const person = {name, art:'', x:50, y:50, zoom:100, values, battlePos:startCell(enemy,n)};
    if (enemy) person.adversary = HostCards.fromActor(person);
    return person;
  }
  const minLimit = (enemy,i) => (!enemy && i === 1) || (enemy && i === 2) ? 0 : 1;
  const portrait = /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/;
  function sheetPlayer(data) {
    if (data?.schemaVersion !== 5 || typeof data.name !== 'string')
      throw Error('请选择车卡器导出的角色 JSON（第 5 版）');
    const player = actor(false,0);
    player.name = data.name.trim();
    if (!player.name || player.name.length > 36) throw Error('角色姓名需为 1 至 36 个字符');
    if (data.characterImage) {
      if (typeof data.characterImage !== 'string' || !portrait.test(data.characterImage))
        throw Error('请使用内含 PNG、JPEG 或 WebP 立绘的角色文件');
      player.art = data.characterImage;
    }
    const limits = [data.hpMax,data.armorMax,data.stressMax,data.hopeMax];
    const tracks = [data.hp,data.armorBoxes,data.stress];
    player.values = player.values.map(([,fallback],i) => {
      let max = limits[i];
      if (max === '' || max === undefined) max = i === 1 ? 0 : fallback;
      if (typeof max === 'string' && /^\d+$/.test(max)) max = Number(max);
      const invalid = () => Error('角色的' + ratings[i][1] + '数值无效');
      if (!Number.isInteger(max) || max < minLimit(false,i) || max > 999) throw invalid();
      if (i === 3) {
        if (!Number.isInteger(data.hope) || data.hope < 0 || data.hope > max) throw invalid();
        return [data.hope,max];
      }
      const boxes = tracks[i];
      if (!Array.isArray(boxes) || !boxes.every(v => typeof v === 'boolean')) throw invalid();
      // 车卡器记录已标记的格子。桌面显示剩余生命、剩余护甲及累计压力。
      const used = boxes.slice(0,max).filter(Boolean).length;
      return [i === 2 ? used : max-used,max];
    });
    if (data.weapons) player.weapons = structuredClone(data.weapons);
    return player;
  }
  const slotNames = {primary:'主武器',secondary:'副武器',inventory0:'库存一',inventory1:'库存二'};
  const boundLimits = [18,12,18,12];
  const maxLimit = (person,i) => person.link ? boundLimits[i] : 999;
  function validatePlayer(player,check) {
    if (player.weapons) {
      check(typeof player.weapons === 'object' && !Array.isArray(player.weapons));
      for (const [key,w] of Object.entries(player.weapons)) {
        check(Object.hasOwn(slotNames,key) && w && Array.isArray(w.modifierContributions));
        check([w.name,w.trait,w.damage,w.feature].every(v=>typeof v==='string'));
      }
    }
    if (player.link) {
      const {id,name,dirty} = player.link;
      check(typeof id === 'string' && id.length && typeof name === 'string');
      if (dirty) {
        check(Array.isArray(dirty.stats) && dirty.stats.every(i=>Number.isInteger(i) && i>=0 && i<4));
        check(Array.isArray(dirty.slots) && dirty.slots.every(k=>Object.hasOwn(slotNames,k) && player.weapons?.[k]));
      }
    }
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
    for (const [side,team] of [data.players,data.enemies].entries()) team.forEach((person,i) => {
      if (person.battlePos === undefined) person.battlePos = startCell(side,i);
      delete person.preset;
      delete person.hand;
    });
    // 旧的剧情钟存储剩余格数，实时钟仍存储剩余秒数。
    for (const c of data.clocks) {
      if (!c.timed && c.marks === undefined && Number.isInteger(c.left)) {
        c.marks = c.total - c.left;
        delete c.left;
      }
    }
    data.squads ??= [];
    data.encounters ??= [];
    for (const preset of data.encounters) preset.members.forEach((p,i)=>{
      if (p.battlePos === undefined) p.battlePos = startCell(true,i);
    });
    data.hostCards ??= [];
    data.environments ??= [];
    data.diceEnabled ??= false;
    data.fear ??= 0;
    return data;
  }
  function fresh(demo = false) {
    const hand = demo ? window.__DOMAIN_CARDS__.filter(card => card.dlhTier === 1).slice(0,3).map(card => ({
      card:window.__DL__.readCard({...structuredClone(card), id:'demo-' + card.iconSrc}),
      count:card.iconSrc === 'p_vitality_healing_rite' ? 2 : 1
    })) : [];
    return {
      demo, hand, squads:[], encounters:[], hostCards:[], environments:[], heat:1, battle:false,
      diceEnabled:false, fear:0,
      playerCount:demo ? 4 : 1, enemyCount:1, selected:0,
      players:Array.from({length:demo ? 4 : 1}, (_,i) => actor(false,i,demo)),
      enemies:[actor(true,0,demo)],
      relations:demo ? [{name:'示范项目',icon:'anchor',value:0,limit:3,hostile:false}] : [],
      clocks:demo ? [{name:'示范项目',total:4,marks:0,raise:true,timed:false,end:0}] : []
    };
  }
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const remaining = (clock, now = Date.now()) => clock.end ? clamp(Math.ceil((clock.end - now) / 1000),0,clock.total) : clock.left;
  function finish(table, index) {
    const clock = table.clocks[index];
    if (clock.completed) return '';
    clock.completed = true;
    clock.end = 0;
    if (clock.timed) clock.left = 0;
    else clock.marks = clock.total;
    const up = clock.raise && table.heat < 6;
    if (up) table.heat++;
    return clock.name + ' 已完成' + (up ? ' · 热度 +1' : '');
  }

  function validated(value) {
    value = upgrade(value);
    const check = condition => { if (!condition) throw Error('备份中的桌面数据无效'); };
    const num = (v,a,b) => check(Number.isInteger(v) && v >= a && v <= b);
    const title = obj => check(typeof obj.name === 'string' && obj.name.trim());
    num(value.heat,1,6);
    num(value.fear,0,12);
    check(typeof value.diceEnabled === 'boolean');
    check(typeof value.battle === 'boolean');
    check(Array.isArray(value.hostCards) && Array.isArray(value.environments));
    const ids = new Set();
    for (const entry of value.hostCards) {
      check(typeof entry.id === 'string' && !!entry.id && !ids.has(entry.id));
      ids.add(entry.id);
      HostCards.validate(entry.card);
    }
    for (const environment of value.environments) HostCards.validate(environment,'environment');
    for (const key of ['relations','clocks','players','enemies','squads','encounters','hand']) check(Array.isArray(value[key]));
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
    const linked = value.players.filter(p=>p.link).map(p=>p.link.id);
    check(new Set(linked).size === linked.length);
    for (const player of value.players) validatePlayer(player,check);
    for (const preset of value.encounters) {
      title(preset);
      check(Array.isArray(preset.members));
      num(preset.members.length,1,32);
    }
    for (const [enemy,team] of [value.players,value.enemies,...value.encounters.map(s=>s.members)].entries()) for (const person of team) {
      title(person);
      num(person.battlePos,-fieldRadius,fieldRadius);
      if (person.combatState !== undefined)
        check(typeof person.combatState === 'string' && Object.hasOwn(combatStates,person.combatState));
      const marks = person.conditions;
      if (marks !== undefined) {
        check(Array.isArray(marks) && marks.length <= Object.keys(conditions).length);
        check(marks.every(name=>typeof name === 'string' && Object.hasOwn(conditions,name)) && new Set(marks).size === marks.length);
      }
      if (person.adversary) {
        check(!!enemy);
        HostCards.validate(person.adversary,'enemy');
      }
      check(!person.art || portrait.test(person.art));
      num(person.x,0,100); num(person.y,0,100); num(person.zoom,100,250);
      check(person.values.length === 4);
      person.values.forEach(([n,max],i) => { num(max,minLimit(enemy,i),999); num(n,0,max); });
    }
    for (const r of value.relations) {
      title(r);
      check(emblems.includes(r.icon) && [3,5].includes(r.limit));
      num(r.value,-r.limit,r.limit);
    }
    for (const c of value.clocks) {
      title(c); num(c.total,1,c.timed ? 359999 : 60);
      check(c.completed === undefined || typeof c.completed === 'boolean');
      if (c.completed) check(c.end === 0 && (c.timed ? c.left === 0 : c.marks === c.total));
      else if (c.timed) num(c.left,1,c.total);
      else num(c.marks,0,c.total-1);
      num(c.end,0,Number.MAX_SAFE_INTEGER);
      check(typeof c.timed === 'boolean' && (c.timed || c.end === 0));
    }
    return value;
  }

  // 带版本号的事务避免两个标签页同时结算同一个计时器。
  async function connect(onRemote, onError, onSaved) {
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
    function save(data,committed,effect) {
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
            try {
              committed?.(snapshot);
              onSaved?.(snapshot,effect);
            } catch (error) { onError(error); }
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
  return {maxLimit, slotNames, heatNames, fieldRadius, rangeBetween, conditions, combatStates, restrained, movementBlock,
    emblemGroups, ratings, actor, sheetPlayer, minLimit, grant, fresh, clamp, remaining, finish, validated, connect};
})();

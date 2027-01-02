(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const desk = $('#desk'), modal = $('#sheet'), menu = $('#options'), editor = $('#app');
  const studio = $('#characterStudio'), characterButton = $('#characters');
  const library = window.__DL__, art = window.__DESK_ART__;
  const {heatNames, ratings, emblemGroups, clamp, remaining} = Campaign;
  const {toast} = library;
  const esc = text => String(text ?? '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
  const label = (value) => (value > 0 ? '+' : '') + value;
  const time = n => [Math.floor(n / 3600),Math.floor(n % 3600 / 60),n % 60].slice(n >= 3600 ? 0 : 1).map(v => String(v).padStart(2,'0')).join(':');
  const btn = (action, text, content, cls = '', extra = '') =>
    `<button type="button" data-do="${action}" class="${cls}" aria-label="${esc(text)}" title="${esc(text)}" ${extra}>${content}</button>`;
  const add = (action, text) => btn(action,text,glyph('plus'),'add');
  const pair = (before, after, dec, inc, limits = [false,false]) =>
    btn(before,dec,glyph('minus'),'step',limits[0] ? 'disabled' : '') + btn(after,inc,glyph('plus'),'step',limits[1] ? 'disabled' : '');
  const line = '<span class="filigree"></span>';
  const conditions = actorConditions({sheet,modal,btn,esc,change});
  const ruler = battleRuler({
    desk, scene:$('#scene'), axis:$('#rangeAxis'), label,
    select(i) {
      if (room.guest || table.selected === i) return;
      table.selected = i;
      db?.save(table);
    },
    move(person,cell) {
      if (room.guest) {
        if (room.canPlay() && person.seat === room.mine) room.send({type:'move',cell});
        return;
      }
      change(() => { person.battlePos = cell; },'','range');
    }
  });
  const menuItems = [
    ['room','link','联机房间'],
    ['undo','undo','撤销上一步'], ['backup','down','备份桌面与卡库'],
    ['restore','up','导入备份'], ['new','star','新建战役'], ['demo','eye','载入示例桌面']
  ];
  let table, db, history = [], page = 0, previewId, storageError = false;
  let ready = false, openStudio, links, canReadPlayer = false;
  // 各个桌面窗口独立控制显示，主持人和投屏可以使用不同视图。
  const statsKey = 'dlh.hideStats.' + location.pathname;
  let tilt, room, showRoom, dice;
  // 沿用车卡器的偏好，桌面统一管理，独立于战役和卡库存档。
  const patronKey = 'dlht.sheet.patron';
  const patronPicker = $('.patron-picker');
  function syncPatron() {
    const frame = studio.querySelector('iframe');
    if (!frame.hasAttribute('src')) return;
    frame.contentWindow.postMessage({type:'dlht:patron',patron:studio.dataset.patron},
      location.protocol === 'file:' ? '*' : location.origin);
  }
  function applyPatron(value) {
    const patron = value === 'archmother' ? 'archmother' : 'hiddenking';
    document.documentElement.dataset.patron = studio.dataset.patron = patron;
    for (const b of patronPicker.children) {
      b.setAttribute('aria-pressed',String(b.dataset.pickPatron === patron));
    }
    syncPatron();
  }
  function bindPatrons() {
    let initial;
    try { initial = localStorage.getItem(patronKey); } catch { /* 仍可在本页换肤 */ }
    applyPatron(initial);
    patronPicker.onclick = e => {
      const b = e.target.closest('[data-pick-patron]');
      if (!b || b.getAttribute('aria-pressed') === 'true') return;
      applyPatron(b.dataset.pickPatron);
      try { localStorage.setItem(patronKey,b.dataset.pickPatron); }
      catch { toast('配色已切换，本次无法保存偏好'); }
    };
    window.addEventListener('storage', e => {
      if (e.key === patronKey || e.key === null) applyPatron(e.newValue);
    });
  }
  function setStatsHidden(hidden) {
    desk.classList.toggle('hide-stats',hidden);
    const toggle = $('#statsToggle');
    const label = (hidden ? '显示' : '隐藏') + '玩家与敌方数值';
    toggle.setAttribute('aria-label',label);
    toggle.title = label + ' (H)';
  }
  function toggleStats() {
    closeAdjust();
    const hidden = !desk.classList.contains('hide-stats');
    setStatsHidden(hidden);
    try { sessionStorage.setItem(statsKey,hidden ? '1' : '0'); } catch { /* 本页仍可切换 */ }
  }
  function setup() {
    $('.city img').src = art.background;
    $('#seal').innerHTML = occultSeal();
    $('#statsToggle').innerHTML = glyph('eye');
    $('#workshop').innerHTML = glyph('cards');
    characterButton.innerHTML = glyph('dossier');
    openStudio = setupStudio();
    let hidden = false;
    try { hidden = sessionStorage.getItem(statsKey) === '1'; } catch { /* 默认为显示 */ }
    setStatsHidden(hidden);
    const levels = heatNames.map((name,i) => i ? btn('heat',`${i} 级 · ${name}`,glyph('flame'),'',
      `data-n="${i}"`) : '').join('');
    $('#heat').innerHTML = `<div class="heat-caption">${line}<b>热度</b><strong></strong><b class="heat-name"></b>${line}</div>
      <div class="fires">${levels}</div>`;
    $('#gear').innerHTML = glyph('gear');
    $('#battle').innerHTML = glyph('swords') + '<b>敌人模式</b><i></i>';
    menu.innerHTML = btn('tilt','倾斜模式',glyph('compass-fill') + '倾斜模式<span></span>') +
      btn('toggle-dice','掷骰',glyph('polyhedron') + '掷骰<i></i>','','role="switch" aria-checked="false"') +
      menuItems.map(([a,i,n]) => btn(a,n,glyph(i) + n)).join('') +
      '<a href="https://banque.ltd/projects/deadlockheart/#战役机制" rel="noopener noreferrer" target="_blank">异锁之心 · 战役规则 ↗</a>';
    bindPatrons();
    tilt = bindDeskTilt(desk,menu,modal,toast);
    for (const [key,name,icon] of [['rel','关系轴','relations'],['clock','倒计时','hourglass']]) {
      $('#' + key + 'Head').innerHTML = '<h2>' + btn(key+'-list','管理全部'+name,
        glyph(icon) + name + '<strong class="ledger-size"></strong>','open-ledger') + '</h2>' + line + add(key+'-add','新增'+name);
    }
    $('#scene').addEventListener('scroll',updateArrows,{passive:true});
  }
  function setMenu(show) {
    menu.hidden = !show;
    tilt.sync();
    $('#gear').setAttribute('aria-expanded', show);
    $('[data-do="undo"]').disabled = !history.length;
  }
  function change(mutator, message, scope = 'all', effect) {
    if (room.guest) return;
    history.push(structuredClone(table));
    if (history.length > 25) history.shift();
    mutator();
    if (scope !== 'replace') links.track(history.at(-1).players);
    else for (const p of table.players) if (p.link) delete p.link.dirty;
    db?.save(table,links.commit,effect);
    if (scope === 'replace') scope = 'all';
    draw(scope);
    if (message) toast(message,null,effect?.roll && effect);
  }
  function undo() {
    if (room.guest || !history.length) return;
    const before = table;
    table = history.pop();
    table.hostCards = before.hostCards;
    if (before.room) table.room=before.room;
    else delete table.room;
    links.track(before.players);
    for (const c of table.clocks) {
      if (c.end && !remaining(c)) { c.end = 0; c.left = 1; }
    }
    db?.save(table,links.commit);
    draw();
    toast('已撤销');
  }
  function draw(scope = 'all') {
    const all = scope === 'all';
    if (all || scope === 'clocks' || scope === 'heat') drawHeat();
    if (all || scope === 'scene') drawScene();
    if (scope === 'range') {
      ruler.draw(table,room);
      focusPlayer();
    }
    if (all || scope === 'relations') drawRelations();
    if (all || scope === 'clocks') drawClocks();
    if (all || scope === 'hand' || scope === 'cast') drawHand(scope === 'cast');
    showLinkStatus();
    dice?.refresh();
    $('[data-do="undo"]').disabled = !history.length;
  }
  function drawHeat() {
    const h = table.heat;
    desk.dataset.heat = h;
    $('.heat-caption strong').textContent = h;
    $('.heat-name').textContent = heatNames[h];
    for (const button of $('#heat .fires').children) {
      const level = Number(button.dataset.n);
      button.classList.toggle('lit',level <= h);
      button.setAttribute('aria-pressed',level === h);
    }
  }
  function drawRelations() {
    $('#relHead .ledger-size').textContent = table.relations.length;
    $('#relations').innerHTML = table.relations.map((r,i) => `<div class="relation item ${r.hostile ? 'hostile' : ''}" data-index="${i}">
      ${btn('rel-edit','编辑关系 · ' + r.name,`<span class="crest">${glyph(r.icon)}</span>
      <span class="who"><b>${esc(r.name)}</b><span class="dots" aria-hidden="true"></span></span>
      <strong></strong>`,'read-rel')}
      ${r.hostile ? '' : `<div class="steps">${pair('rel-down','rel-up','降低关系','提升关系')}</div>`}
    </div>`).join('') || btn('rel-add','新增关系轴','＋ 添加势力','empty');
    for (const row of desk.querySelectorAll('#relations .relation')) updateRelation(row);
  }
  function updateRelation(row) {
    const r=table.relations[row.dataset.index];
    row.classList.toggle('bad',r.hostile || r.value<0);
    row.classList.toggle('good',!r.hostile && r.value>0);
    row.querySelector('strong').textContent=r.hostile?'敌对':label(r.value);
    row.querySelector('.dots').innerHTML=Array.from({length:r.limit*2+1},(_,j)=>{
      const n=j-r.limit;
      const active=n>=Math.min(0,r.value) && n<=Math.max(r.value,0);
      return `<i class="${active?'on ':''}${n===r.value?'now ':''}${!n?'origin':''}"></i>`;
    }).join('');
    if (r.hostile) return;
    const [down,up]=row.querySelectorAll('.step');
    down.title=r.value===-r.limit?'转为敌对…':'降低关系';
    down.setAttribute('aria-label',down.title);
    if (r.value===r.limit && up.matches(':focus-visible')) down.focus({preventScroll:true});
    up.disabled=r.value===r.limit;
  }
  const ringMarks = (clock,amount) => clock.timed ? Math.ceil(amount / clock.total * 12) : amount;
  function ring(clock,amount) {
    const total = clock.timed ? 12 : clock.total;
    const active = ringMarks(clock,amount);
    const gap = total > 30 ? 0.5 : Math.min(1.7,25/total);
    const dash = 100/total - gap;
    const circle = `<circle r="26" cx="32" cy="32" pathLength="100" stroke-dasharray="${dash} ${gap}"`;
    return `<svg viewBox="0 0 64 64" aria-hidden="true" data-marks="${active}">
      <g fill="none" stroke-width="6.3" transform="rotate(${-90 + gap * 1.8} 32 32)">
        ${circle} stroke="#efe1c538"/><circle r="26" cx="32" cy="32" pathLength="100" stroke="currentColor"
        stroke-dasharray="${Array(active).fill(dash + ' ' + gap).join(' ')} 0 100"/>
        <circle r="20.5" cx="32" cy="32" stroke-width="1" opacity=".55" stroke="currentColor"/>
      </g></svg>`;
  }
  function drawClocks() {
    $('#clockHead .ledger-size').textContent = table.clocks.filter(c => !c.completed).length;
    $('#clocks').innerHTML = table.clocks.map((c,i) => {
      const amount = c.timed ? remaining(c,Date.now()+(room.timeOffset || 0)) : c.marks;
      const done = c.completed;
      const mark = done ? '已完成' : c.timed ? (c.end ? '暂停' : '继续') : '标记一格';
      const status = done ? '已完成' : c.timed ? time(amount) : `已标记 <em>${amount}</em> / ${c.total} 格`;
      const center = done ? glyph('checkmark') : c.timed ? glyph(c.end ? 'pause' : 'play') : `<strong>${amount}</strong>`;
      return `<div class="clock item ${done ? 'completed' : c.timed ? 'realtime' : ''}" data-index="${i}">
        ${btn('advance',mark,ring(c,done && c.timed ? c.total : amount) + center,'dial',done ? 'disabled' : '')}
        ${btn('clock-edit',done ? c.name + ' · 已完成' : '编辑倒计时 · ' + c.name,`<b>${esc(c.name)}</b>
          <span class="remaining">${status}${c.raise && !done ? glyph('flame') : ''}</span>`,'read-clock',done ? 'disabled' : '')}
        ${done ? btn('clear-clock','移除已完成的倒计时 · ' + c.name,'移除','clear-clock') :
          c.timed ? btn('advance',mark,mark,'time-switch') :
          `<div class="steps">${pair('rewind','advance','撤回标记','标记一格',[!amount,false])}</div>`}
      </div>`;
    }).join('') || btn('clock-add','新增倒计时','＋ 开始倒计时','empty');
  }
  function tick() {
    if (!ready || room.guest && room.status!=='online') return;
    const over = [];
    table.clocks.forEach((c,i) => {
      if (!c.end) return;
      const left = remaining(c,Date.now()+(room.timeOffset || 0));
      if (left === 0 && !room.guest) over.unshift(i);
      else {
        const clock = $('#clocks').children[i];
        clock.querySelector('.remaining').firstChild.textContent = time(left);
        const dial = clock.querySelector('svg');
        if (+dial.dataset.marks !== ringMarks(c,left)) dial.outerHTML = ring(c,left);
      }
    });
    if (over.length) {
      const messages = [];
      if (modal.open && modal.dataset.kind === 'clock' &&
          over.some(i => table.clocks[i] === modal.querySelector('form').clock)) modal.close();
      change(() => over.forEach(i => messages.push(Campaign.finish(table,i))), '', 'clocks');
      toast(messages.join(' · '));
    }
    if (modal.open && modal.dataset.kind === 'clocks') modal.querySelector('form').refreshClocks();
  }
  function photoStyle(img, person) {
    const frame = img.parentElement;
    frame.classList.toggle('unassigned',!person.art);
    img.hidden = !person.art;
    if (!person.art) {
      img.removeAttribute('src');
      if (!frame.querySelector('.silhouette')) img.insertAdjacentHTML('afterend','<i class="silhouette">' + glyph('no-portrait') + '</i>');
      return;
    }
    frame.querySelector('.silhouette')?.remove();
    img.src = person.art;
    img.style.objectPosition = person.x + '% ' + person.y + '%';
    img.style.transformOrigin = img.style.objectPosition;
    img.style.objectFit = person.fit ? 'contain' : 'cover';
    img.style.transform = `scale(${person.zoom / 100})`;
  }
  const resources = key => ratings.map(([icon,name,color],i) => key === 'enemy' && i === 3 ? ['skull','恐惧','#ffae70'] : [icon,name,color]);

  const actorAt = (key,n) => (key === 'player' ? table.players : table.enemies)[n];
  const onStage = () => table.playerCount + (table.battle ? table.enemyCount : 0);
  const visiblePlayers = () => table.players.slice(0,table.playerCount);
  function enemyHealth(p) {
    if (!p.hasHealth) return '';
    const [now,max]=p.values[0];
    return `<div class="enemy-health" role="meter" aria-label="生命 ${now}/${max}"
      aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${now}" style="--hp:${100*now/max}%">
      <span>${glyph('heart')}<strong>${now}</strong><small>/${max}</small></span>
      <i></i></div>`;
  }
  function closeAdjust() {
    const stat = $('#scene .adjusting');
    if (!stat) return;
    stat.classList.remove('adjusting');
    stat.querySelector('.amount').setAttribute('aria-expanded','false');
  }
  function drawScene() {
    const environment = $('#environment');
    environment.hidden = !table.environments.length;
    environment.innerHTML = glyph('globe-americas-fill') + '<span>环境</span> ' + table.environments.length;
    environment.title = table.environments.map(c=>c.name).join(' · ');
    const scene = $('#scene'), count = onStage(), battle = table.battle;
    const players = visiblePlayers();
    const shown = [...players,...(battle ? table.enemies.slice(0,table.enemyCount) : [])];
    const previousScroll = scene.scrollLeft;
    desk.classList.toggle('combat',battle);
    desk.classList.toggle('lineup',count >= 2);
    desk.classList.toggle('crowd',count >= 3);
    desk.classList.toggle('full',count >= 6);
    desk.classList.toggle('mass',count > 8);
    desk.dataset.total = count;
    $('#battle').setAttribute('aria-pressed',battle);
    $('#roster').innerHTML = glyph('people-fill') + '<b>主持人</b><strong>' + count + '</strong>';
    const columns = Math.min(count,Math.max(8,Math.floor(scene.clientWidth / 106)));
    scene.style.setProperty('--total',columns);
    scene.innerHTML = shown.map((p,j) => {
      const isPlayer = j < players.length;
      const key = isPlayer ? 'player' : 'enemy';
      const n = isPlayer ? j : j-players.length;
      const selected = isPlayer && table.selected === n;
      const who = isPlayer ? '玩家' : '敌人';
      const stats = room.guest && !isPlayer ? enemyHealth(p) : resources(key).map(([icon,name,color],i) => {
        if (p.adversary && i !== 0 && i !== 2) return '';
        const [current,max] = p.values[i];
        return `<div class="stat${max > 9 && current > 9 ? ' wide' : ''}" style="--stat:${color}" data-index="${i}">
          ${btn('adjust',name + ' ' + current + '/' + max, glyph(icon) + `<strong>${current}<small>/${max}</small></strong>`,'amount','aria-expanded="false"')}
          <div class="adjust-tools">
            ${btn('less','减少'+name,glyph('minus'),'step',!current ? 'disabled' : '')}
            ${btn('actor','编辑'+name,`<span>${name}</span><strong>${current}/${max}</strong>`,'stat-title')}
            ${btn('more',i===0 && p.combatState==='昏迷' ? '盟友治疗，生命 +1 并苏醒' : '增加'+name,glyph('plus'),'step',current >= max ? 'disabled' : '')}
          </div>
        </div>`;
      }).join('');
      const offset = (2*j - count + 1) / Math.max(count-1,1);
      const angle = offset < 0 ? 'out-left' : 'out-right';
      const frame = art.frames[j % art.frames.length];
      const switchPlayer = isPlayer && !selected;
      const mine=room.guest && room.mine && p.seat===room.mine;
      const portrait = battle ? '<button type="button" class="portrait-hit"></button>' :
        btn(switchPlayer ? 'select-player' : 'actor',switchPlayer ? '选中玩家 · ' + p.name : '编辑' + who + ' · 上传立绘',
          '<span class="upload">' + (switchPlayer ? glyph('star') + ' 选中' : glyph('image') + ' 立绘') + '</span>','portrait-hit');
      return `<article class="actor ${key} ${angle} ${selected ? 'chosen' : ''} ${mine?'mine':''}" data-actor="${key}" data-pos="${n}"
          ${p.combatState ? 'data-combat="'+esc(p.combatState)+'"' : ''} style="--distance:${Math.abs(offset)}">
        <div class="paper"><div class="photo"><img draggable="false" alt="${esc(p.name)}"></div>${frame}</div>
        ${portrait}
        ${conditions.badge(p,room.guest)}
        ${battle ? '' : '<span class="ribbon">' + glyph('star') + '<span>' + (mine?'我':who) + '</span></span>'}
        ${btn('actor','编辑' + who + ' · ' + p.name,`<b>${esc(p.name)}</b>${glyph('edit')}`,'actor-name')}
        ${isPlayer && p.link ? btn('relink','车卡同步','', 'link-status') : ''}
        <div class="actor-base">
          ${conditions.bar(p,room.guest)}
          <div class="stats">${stats}</div>
        </div>
      </article>`;
    }).join('');
    for (const [j,node] of [...scene.children].entries()) {
      photoStyle(node.querySelector('img'),shown[j]);
    }
    scene.scrollLeft = previousScroll;
    ruler.draw(table,room);
    updateArrows();
  }
  function showLinkStatus() {
    for (const btn of desk.querySelectorAll('.link-status')) {
      const p = table.players[+btn.closest('.actor').dataset.pos];
      const error = p.link.dirty && links.errors.get(p.link.id);
      const title = error ? error+' · 点击重试' : p.link.dirty ? '正在同步' : '已连接 · '+p.link.name;
      btn.disabled = !error;
      btn.classList.toggle('failed',!!error);
      btn.title = title;
      btn.setAttribute('aria-label',title);
      btn.textContent = error ? '重试' : p.link.dirty ? '…' : '↔';
    }
  }
  function updateArrows() {
    const sc = $('#scene');
    if (onStage() < 2) {
      $('#back').hidden = $('#forward').hidden = true;
      return;
    }
    $('#back').hidden = sc.scrollLeft < 1;
    $('#forward').hidden = sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 1;
  }
  function focusPlayer() {
    const sc = $('#scene'), actor = sc.querySelector('.chosen');
    if (!actor || sc.scrollWidth <= sc.clientWidth) return;
    const x = actor.offsetLeft;
    if (x < sc.scrollLeft || x + actor.offsetWidth > sc.scrollLeft + sc.clientWidth) {
      sc.scrollLeft = x - (sc.clientWidth - actor.offsetWidth) / 2;
    }
  }
  const handArt = new WeakMap();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const casts = new Set();
  let castGeneration = 0;
  function stopCasts() {
    castGeneration++;
    for (const stop of casts) stop();
  }
  document.addEventListener('visibilitychange',() => { if (document.hidden) stopCasts(); });
  function pageSize() { return window.innerWidth <= 600 ? 2 : window.innerWidth <= 900 ? 4 : 5; }
  function drawHand(keepCasts = false) {
    if (!keepCasts) stopCasts();
    $('#hand').classList.toggle('empty-hand',!table.hand.length);
    $('#patron').innerHTML = line + btn('grant','向全队发放守护神恩惠', glyph('eye') + '<b>守护神恩惠</b>' + glyph('plus')) + line;
    const size = pageSize(), pages = Math.ceil(table.hand.length/size);
    page = clamp(page,0,Math.max(0,pages-1));
    const start = page * size;
    const batch = table.hand.slice(start,start+size);
    $('#fan').style.setProperty('--slots',batch.length);
    $('#fan').innerHTML = (pages > 1 ? btn('prev','上一组','‹','arrow') : '') +
      batch.map(({card,count},j) => {
        const d = j - (batch.length - 1)/2;
        const title = esc(card.title || '未命名');
        return `<div class="hand-slot${count > 1 ? ' stacked' : ''}" data-index="${j+start}"
            style="--drop:${d*d*.34}vh;--fan:${d*2.6}deg;--boon:${library.THEMES[card.theme].accent}">
          <div class="lift">
            <div class="boon-pose">
              <div class="boon-turn">
                <button class="card-top" type="button" data-do="view" aria-label="${title} · ${count} 次，翻至背面" aria-expanded="false">
                  <strong>×${count}</strong>
                </button>
                <div class="card-action" inert>
                  <img alt="" draggable="false">
                  <button type="button" data-do="view" class="turn-back" aria-label="翻回正面"></button>
                  <button type="button" data-do="use" ${room.guest && !room.canAct() ? 'disabled' : ''}><img class="boon-icon" alt="" draggable="false" src="${library.themeSymbol(card.theme)}"><b>使用恩惠</b></button>
                  ${btn('manage','调整次数或归还','×' + count + ' ' + glyph('edit'))}
                </div>
              </div>
              ${count > 1 ? '<canvas class="reserve" aria-hidden="true" width="520" height="728"></canvas>' : ''}
            </div>
          </div>
        </div>`;
      }).join('') + (pages > 1 ? btn('next','下一组','›','arrow') : '');
    document.querySelectorAll('.hand-slot').forEach(node => {
      const card = table.hand[node.dataset.index].card;
      const button = node.querySelector('.card-top');
      node.querySelector('.card-action > img').src = library.cardBack(card);
      let print = handArt.get(card);
      if (!print) {
        const canvas = document.createElement('canvas');
        canvas.setAttribute('aria-label',card.title || '未命名');
        print = {canvas, ready:library.preview(canvas,card,{black:true})};
        handArt.set(card,print);
      }
      button.prepend(print.canvas);
      const reserve = node.querySelector('.reserve');
      print.ready.then(() => {
        if (reserve?.isConnected) reserve.getContext('2d').drawImage(print.canvas,0,0,reserve.width,reserve.height);
      }).catch(() => {
        handArt.delete(card);
        button.prepend(document.createTextNode(card.title || '未命名'));
        toast('无法绘制卡面');
      });
      node.addEventListener('pointerenter',e => {
        if (e.pointerType === 'mouse' && !$('.hand-slot.uncovering')) lift(node);
      });
      node.addEventListener('pointermove',e => {
        if (e.pointerType !== 'mouse' || reducedMotion.matches || !node.matches('.up:not(.flipped,.uncovering)')) return;
        const r = node.querySelector('.lift').getBoundingClientRect();
        const x = clamp((e.clientX-r.left)/r.width,0,1);
        const y = clamp((e.clientY-r.top)/r.height,0,1);
        library.poseCard(node, (x-.5)*1.35, (y-.5)*1.2);
      });
      node.addEventListener('pointerleave',e => {
        if (e.pointerType === 'mouse' && !node.matches('.flipped,.uncovering')) lower(node);
      });
      button.addEventListener('focus',() => { if (button.matches(':focus-visible')) lift(node); });
      node.addEventListener('click',e => { if (!e.target.closest('button')) turnBoon(node,e); });
      node.addEventListener('focusout',e => { if (e.relatedTarget && !node.contains(e.relatedTarget)) lower(node); });
    });
  }
  function lower(node) {
    if (!node) return;
    node.classList.remove('up','flipped','uncovering');
    const front = node.querySelector('.card-top');
    front.inert = false;
    front.setAttribute('aria-expanded','false');
    node.querySelector('.card-action').inert = true;
    node.style.removeProperty('--shift');
    library.poseCard(node,0,0);
  }
  function lift(node) {
    if (node.classList.contains('up')) return;
    lower($('.hand-slot.up'));
    const slot = node.getBoundingClientRect();
    const width = Math.min(Math.max(innerHeight*.48,Math.min(innerHeight*.6,340)),innerWidth*.82,540);
    const left = (slot.left + slot.right - width) / 2;
    const gutter = Math.max(14, $('#fan .arrow')?.getBoundingClientRect().width || 0);
    node.style.setProperty('--raised',width+'px');
    node.style.setProperty('--shift',clamp(left,gutter,innerWidth-gutter-width)-left+'px');
    node.classList.add('up');
    node.querySelector('.card-top').setAttribute('aria-expanded','true');
  }
  function turnBoon(node, event) {
    if (node.classList.contains('uncovering')) return;
    const wasUp = node.classList.contains('up');
    lift(node);
    if (!wasUp && event.pointerType === 'touch') return;
    const back = node.classList.toggle('flipped');
    const face = node.querySelector('.card-top');
    const action = node.querySelector('.card-action');
    library.poseCard(node,0,0);
    face.inert = back;
    action.inert = !back;
    (back ? action.querySelector('[data-do="use"]:enabled') || action.querySelector('.turn-back') : face).focus({preventScroll:true});
  }
  function useBoon(i, by, keyboard = false, confirmed, at) {
    const {card,count} = table.hand[i];
    const node = $('#fan .flipped[data-index="'+i+'"]');
    const rect = node?.querySelector('.lift').getBoundingClientRect();
    const animate = !reducedMotion.matches && !desk.hidden && !document.hidden;
    const generation = castGeneration;
    const previous = new Map();
    if (node && animate && count === 1) {
      for (const slot of document.querySelectorAll('.hand-slot')) {
        previous.set(table.hand[slot.dataset.index].card,slot.getBoundingClientRect().left);
      }
    }
    // 先结算。刷新、撤销和跨窗口同步都不依赖动画是否播完。
    if (confirmed) {
      table=confirmed;
      drawHand(true);
    } else change(() => {
      if (--table.hand[i].count === 0) table.hand.splice(i,1);
    },'','cast',{index:i,by:by || '主持人',play});
    $('#boonStatus').textContent = (by ? by+' 使用了 ' : '') + card.title +
      (count > 1 ? '，剩余 ' + (count-1) + ' 次' : '，恩惠已用尽');
    const next = node && count > 1 && $('#fan [data-index="' + i + '"]');
    if (keyboard) (next ? next.querySelector('.card-top') : $('#patron button')).focus({preventScroll:true});
    if (confirmed || !table.room || !db) play(at);

    function play(start) {
      if (generation!==castGeneration) return;
      const delay = Number.isFinite(start) ? Math.min(350,start-Date.now()-(room.timeOffset || 0)) : 0;
      if (delay < -1500) return;
      if (by && (node || !animate)) toast(by+' 使用了 '+card.title);
      if (!animate || desk.hidden || document.hidden) return;
      const begins = performance.now()+delay;
      if (next?.isConnected) {
        next.classList.add('uncovering');
        next.querySelector('.boon-turn').style.animationDelay=delay+'ms';
        library.poseCard(next,0,0);
        lift(next);
      } else if (previous.size) {
        for (const slot of document.querySelectorAll('.hand-slot')) {
          const from = previous.get(table.hand[slot.dataset.index].card);
          if (from === undefined) continue;
          const dx = from - slot.getBoundingClientRect().left;
          slot.animate({translate:[dx + 'px','0px']},{duration:380,delay:380+delay,fill:'backwards',easing:'cubic-bezier(.2,.8,.25,1)'});
        }
      }
      const back = node?.querySelector('.card-action') || boonFace(card,handArt.get(card));
      if (casts.size>=3) casts.values().next().value();
      const stop = castBoon(desk,back,rect,card,by,begins,() => {
        if (!next?.isConnected || !next.classList.contains('uncovering')) return;
        next.classList.remove('uncovering');
        if (!next.matches(':focus-within')) lower(next);
      },() => casts.delete(stop));
      casts.add(stop);
    }
  }

  function sheet(title, content, submit, onSave, remove = null, kind = '') {
    setMenu(false);
    lower($('.hand-slot.up'));
    modal.dataset.kind = kind;
    modal.scrollTop = 0;
    modal.innerHTML = `<form>
      <div class="dialog-top"><h2 id="sheetTitle">${title}</h2>${btn('close','关闭',glyph('close'))}</div>
      <div class="dialog-body">${content}<div class="message" role="alert"></div></div>
      <div class="actions">${remove ? btn('remove', remove[0],remove[0],'danger') : ''}
        ${btn('close','取消','取消','cancel')}
        <button type="submit" class="primary">${submit}</button>
      </div></form>`;
    if (['room','relations','relation','clocks','clock'].includes(kind)) printSky(modal.querySelector('.dialog-top'));
    const form = modal.querySelector('form');
    updateSteppers(form);
    form.onsubmit = e => {
      e.preventDefault();
      try {
        const result = onSave(form, Object.fromEntries(new FormData(form)));
        if (result !== false) modal.close();
      } catch (err) { $('.message').textContent = err.message; }
    };
    modal.querySelectorAll('[data-do="close"]').forEach(b => b.onclick = () => modal.close());
    if (remove) modal.querySelector('[data-do="remove"]').onclick = () => { modal.close(); remove[1](); };
    if (!modal.open) modal.showModal();
    tilt.sync();
    return form;
  }
  const nameInput = (value, title = '名称') =>
    `<label>${title}<input type="text" name="name" autocomplete="off" maxlength="36" required pattern=".*\\S.*" value="${esc(value)}"></label>`;
  const numInput = (name,val,min,max,caption = '') =>
    `<input type="number" name="${name}" value="${val}" min="${min}" max="${max}" required aria-label="${caption || name}">`;
  const stepper = (name,value,min,max,caption,mode = '',title = caption) =>
    `<div class="counter ${mode}"><span>${esc(title)}</span><div class="ledger-step">
      ${btn('decrement','减少'+caption,glyph('minus'))}
      ${numInput(name,value,min,max,caption)}
      ${btn('increment','增加'+caption,glyph('plus'))}
    </div></div>`;
  function updateSteppers(root) {
    for (const input of root.querySelectorAll('.ledger-step input')) {
      const locked = input.disabled || input.readOnly;
      input.previousElementSibling.disabled = locked || input.valueAsNumber <= +input.min;
      input.nextElementSibling.disabled = locked || input.valueAsNumber >= +input.max;
    }
  }
  modal.addEventListener('input', e => {
    const field = e.target.closest('.counter');
    if (field) updateSteppers(field);
  });
  modal.addEventListener('click', e => {
    const button = e.target.closest('.ledger-step button');
    if (!button || button.disabled) return;
    const input = button.parentElement.querySelector('input');
    if (input.disabled || input.readOnly) return;
    if (button.dataset.do === 'increment') input.stepUp();
    else input.stepDown();
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const check = (name,title,on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}>${title}</label>`;
  // 整个清单是一份草稿，保持输入框和原计时器的对应关系，不用行号绑定计时器。
  function manageLedger(key) {
    const clocks = key === 'clocks';
    const title = clocks ? '倒计时' : '关系轴';
    const form = sheet(title+'管理',`<div class="records"></div>
      <div class="record-add">${btn('append','新增'+title,glyph('plus')+' 新增'+title)}
      ${clocks ? btn('append-time','新增实时计时',glyph('hourglass')+' 实时计时') : ''}
      <span class="ledger-count"></span></div>`,'应用更改',save,null,key);
    const list = form.querySelector('.records');
    const rows = () => [...list.children];
    const message = form.querySelector('.message');
    function refresh() {
      const entries = rows();
      form.querySelector('.ledger-count').textContent = entries.length + ' 项';
      entries.forEach((row,i) => {
        row.querySelector('[data-do=earlier]').disabled = !i;
        row.querySelector('[data-do=later]').disabled = i === entries.length - 1;
      });
    }
    const moveTools = btn('earlier','上移','↑') + btn('later','下移','↓') + btn('discard','移除本项',glyph('close'),'discard');
    function append(original, timed = false) {
      const c = original || (!clocks ? {name:'',icon:'anchor',value:0,limit:3} :
        timed ? {name:'',timed:true,total:300,left:300} : {name:'',total:4,marks:0});
      const row = document.createElement('fieldset');
      row.className = 'record';
      row.innerHTML = `<div class="record-head">
        ${clocks ? '<span class="rec-badge"></span>' : btn('emblem','更换图标',glyph(c.icon),'rec-badge')}
        ${nameInput(c.name,clocks ? '倒计时名称' : '势力或人物')}
        <div class="record-tools">${moveTools}</div>
      </div><div class="record-settings"></div>`;
      const controls = row.querySelector('.record-settings');
      if (clocks) {
        // 到期条目继续占据原来的位置。只读行不参与二次结算，仍允许排序、移除。
        row.settled = () => {
          row.classList.add('complete','settled');
          row.querySelector('.rec-badge').textContent = '已完成';
          row.querySelector('[name=name]').readOnly = true;
          controls.textContent = c.timed ? '计时结束' : c.total + ' / ' + c.total + ' 格';
          row.read = () => ({...c,name:row.querySelector('[name=name]').value.trim() || c.name});
          row.oninput = row.tick = null;
        };
        if (c.completed) {
          row.settled();
          list.append(row);
          return;
        }
      }
      const input = name => row.elements.namedItem(name);
      const control = id => row.querySelector('[data-do="'+id+'"]');
      if (!clocks) {
        let icon = c.icon;
        controls.innerHTML = `<label>范围<select name="limit"><option value="3">±3</option>
          <option value="5" ${c.limit===5?'selected':''}>±5</option></select></label>
          ${stepper('value',c.value,-c.limit,c.limit,'关系值')}
          ${check('hostile','敌对',c.hostile)}${check('plot','开启幕后黑手',false)}`;
        const palette = document.createElement('div');
        palette.className = 'record-icons';
        palette.hidden = true;
        row.append(palette);
        control('emblem').onclick = () => {
          if (!palette.childElementCount) {
            palette.innerHTML = emblemGroups.map(([group,items]) => `<div><span>${group}</span>
              ${items.map(([k,label]) => btn('symbol',label,glyph(k),'',`data-symbol="${k}"`)).join('')}</div>`).join('');
            palette.onclick = e => {
              const chosen = e.target.closest('[data-symbol]');
              if (!chosen) return;
              icon = chosen.dataset.symbol;
              control('emblem').innerHTML = glyph(icon);
              palette.hidden = true;
              control('emblem').focus();
            };
          }
          palette.hidden = !palette.hidden;
          for (const b of palette.querySelectorAll('button')) b.setAttribute('aria-pressed',b.dataset.symbol === icon);
        };
        row.update = () => {
          const limit = +input('limit').value, hostile = input('hostile').checked;
          const n = input('value');
          n.min = -limit;
          n.max = limit;
          n.readOnly = hostile;
          input('plot').closest('label').hidden = !hostile;
          updateSteppers(row);
        };
        input('limit').onchange = () => {
          const n = +input('limit').value;
          input('value').value = clamp(+input('value').value,-n,n);
          row.update();
        };
        row.read = () => ({name:input('name').value.trim(),icon,value:+input('value').value,
          limit:+input('limit').value,hostile:input('hostile').checked});
      } else {
        const start = c.timed ? Math.max(1,remaining(c)) : 300;
        let edited = false;
        controls.innerHTML = `<label>方式<select name="type"><option value="marks">标记</option>
          <option value="time" ${c.timed?'selected':''}>实时</option></select></label>
          ${stepper('marks',c.marks || 0,0,60,'已标记','step-only')}
          ${stepper('total',c.timed?4:c.total,1,60,'总格数','step-only')}
          ${stepper('min',Math.floor(start/60),0,5999,'剩余分钟','time-only')}
          ${stepper('sec',start%60,0,59,'剩余秒','time-only')}
          ${check('paused','暂停',!!original && c.timed && !c.end)}
          ${check('raise','结束升温',c.raise)}`;
        input('paused').closest('label').classList.add('time-only');
        const badge = row.querySelector('.rec-badge');
        const isTime = () => input('type').value === 'time';
        const seconds = () => +input('min').value * 60 + +input('sec').value;
        row.update = () => {
          const live = isTime();
          for (const el of row.querySelectorAll('.time-only,.step-only')) {
            el.hidden = el.classList.contains('time-only') !== live;
            el.querySelector('input').disabled = el.hidden;
          }
          const total = +input('total').value, marks = +input('marks').value;
          input('marks').max = total;
          updateSteppers(row);
          row.classList.toggle('complete',!live && total > 0 && marks === total);
          badge.textContent = live ? time(edited || !c.timed ? seconds() : remaining(c)) :
            (marks === total && total ? '已满' : marks + ' / ' + total);
          row.style.setProperty('--progress',(live ? 0 : clamp(marks/(total || 1),0,1)*100)+'%');
        };
        for (const k of ['min','sec']) input(k).oninput = () => { edited = true; };
        row.tick = () => {
          if (original?.completed) {
            row.settled();
            message.textContent = original.name + ' 已到期并结算';
            refresh();
          } else if (isTime() && c.end && !edited) {
            const left = remaining(c);
            badge.textContent = time(left);
            if (![input('min'),input('sec')].includes(document.activeElement)) {
              input('min').value = Math.floor(left/60);
              input('sec').value = left%60;
              updateSteppers(row);
            }
          }
        };
        row.read = () => {
          const rec = {name:input('name').value.trim(),timed:isTime(),raise:input('raise').checked,end:0};
          if (rec.timed) {
            const same = c.timed && !edited;
            rec.left = same ? remaining(c) : seconds();
            if (!rec.left && !same) throw Error(rec.name + ' 的时长至少为一秒');
            rec.total = Math.max(rec.left,c.timed ? c.total : 0);
            if (!input('paused').checked) rec.end = (same && c.end) || Date.now()+rec.left*1000;
          } else {
            rec.total = +input('total').value;
            rec.marks = +input('marks').value;
          }
          return rec;
        };
      }
      row.oninput = row.update;
      row.update();
      list.append(row);
      if (!original) {
        refresh();
        input('name').focus();
      }
    }
    form.addEventListener('click',e => {
      const button = e.target.closest('button[data-do]');
      if (!button) return;
      const row = button.closest('.record');
      const action = button.dataset.do;
      switch (action) {
        case 'append': case 'append-time': append(null,action==='append-time'); break;
        case 'earlier': row.previousElementSibling.before(row); break;
        case 'later': row.nextElementSibling.after(row); break;
        case 'discard': row.remove(); break;
        default: return;
      }
      refresh();
    });
    function save() {
      const entries = rows();
      const updates = entries.map(row => row.read());
      const done = [];
      change(() => {
        table[key] = updates;
        for (let i = updates.length - 1; i >= 0; i--) {
          const c = updates[i];
          if (clocks) {
            if (!c.completed && (c.timed ? !c.left : c.marks === c.total)) done.push(Campaign.finish(table,i));
          } else if (c.hostile && entries[i].elements.namedItem('plot').checked) {
            table.clocks.push({name:'幕后黑手 · '+c.name,total:6,marks:0,raise:true,timed:false,end:0});
          }
        }
      });
      if (done.length) toast(done.join(' · '));
    }
    for (const c of table[key]) append(c);
    if (!list.children.length) append(null);
    refresh();
    if (clocks) form.refreshClocks = () => rows().forEach(row => row.tick?.());
  }
  function editRel(index, atLimit = false) {
    const old = table.relations[index];
    const r = old || {name:'',icon:'anchor',limit:3,value:0};
    const icons = emblemGroups.map(([title,group]) => `<fieldset><legend>${title}</legend><div>${group.map(([key,name]) =>
      `<label title="${name}"><input type="radio" name="icon" value="${key}" aria-label="${name}" ${key === r.icon ? 'checked' : ''}><span>${glyph(key)}</span></label>`).join('')}</div></fieldset>`).join('');
    const form = sheet(old ? '调整关系轴' : '新增关系轴',
      nameInput(r.name,'势力或人物') + `<div class="relation-preview"></div><div class="picker">${icons}</div>
      <div class="cols">
        <label>范围<select name="limit"><option value="3">−3 至 +3</option><option value="5" ${r.limit===5 ? 'selected' : ''}>−5 至 +5</option></select></label>
        ${stepper('value',r.value,-r.limit,r.limit,'关系值')}
      </div>` + check('hostile', '敌对 · 停用掷骰修正', r.hostile || atLimit) +
      (atLimit ? '<p>关系已达下限。由主持人决定是否转为敌对。</p>' : '') +
      check('plot','同时开启「幕后黑手」倒计时',false), '保存', (_,v) => {
        const rec = {name:v.name.trim(),icon:v.icon,limit:+v.limit,value:+v.value,hostile:!!v.hostile};
        change(() => {
          if (old) table.relations[index] = rec;
          else table.relations.push(rec);
          if (v.hostile && v.plot) table.clocks.push({name:'幕后黑手 · ' + rec.name,total:6,marks:0,raise:true,timed:false,end:0});
        });
        if (!old) $('#relations').scrollTop = $('#relations').scrollHeight;
      },old && ['移除',() => change(() => table.relations.splice(index,1),'关系轴已移除','relations')],'relation');
    const fields = form.elements;
    function update() {
      const limit = +fields.limit.value;
      fields.value.min = -limit;
      fields.value.max = limit;
      fields.value.value = clamp(+fields.value.value,-limit,limit);
      fields.plot.closest('label').hidden = !fields.hostile.checked;
      fields.value.readOnly = fields.hostile.checked;
    }
    const preview = form.querySelector('.relation-preview');
    function showValue() {
      updateSteppers(form);
      const n = +fields.value.value, limit = +fields.limit.value;
      preview.innerHTML = Array.from({length:2*limit+1},(_,i) => btn('set-score','关系 ' + label(i-limit),label(i-limit),
        i < limit ? 'bad' : i > limit ? 'good' : '',`aria-pressed="${i-limit === n}" data-value="${i-limit}"`)).join('');
      preview.hidden = fields.hostile.checked;
    }
    preview.onclick = e => {
      const target = e.target.closest('[data-value]');
      if (target) { fields.value.value = target.dataset.value; showValue(); }
    };
    fields.value.oninput = showValue;
    fields.limit.onchange = fields.hostile.onchange = () => { update(); showValue(); };
    update();
    showValue();
  }
  function editClock(index) {
    const old = table.clocks[index];
    const c = old || {name:'',total:4,marks:0,raise:false,timed:false,end:0};
    const left = c.timed ? Math.max(1,remaining(c)) : 0;
    const form = sheet(old ? '调整倒计时' : '新增倒计时',
      nameInput(c.name) + (!old ? '<div class="presets"><button type="button">警局取证</button><button type="button">幕后黑手</button></div>' : '') +
      `<label>推进方式<select name="type"><option value="steps">标记推进</option><option value="seconds" ${c.timed ? 'selected' : ''}>实时计时</option></select></label>
      <div class="clock-preview"></div>
      <div class="cols" id="stepFields">
        ${stepper('total',c.timed ? 4 : c.total,1,60,'总格数')}
        ${stepper('marks',c.timed ? 0 : c.marks,0,60,'已标记')}
      </div>
      <div class="cols" id="timeFields">
        ${stepper('min',c.timed ? Math.floor(left / 60) : 5,0,5999,'剩余分钟')}
        ${stepper('sec',c.timed ? left % 60 : 0,0,59,'剩余秒')}
      </div>` + check('paused','暂停计时', c.timed && !c.end) + check('raise','结束时热度 +1',c.raise),
      old ? '保存' : '开始', (_,v) => {
        const timed = v.type === 'seconds';
        const seconds = +v.min*60 + +v.sec;
        if (timed && !seconds) throw Error('计时时长至少为一秒');
        const same = c.timed && timed && seconds === left;
        const end = !timed || v.paused ? 0 : (same && c.end) || Date.now() + seconds*1000;
        const rec = {name:v.name.trim(),timed,raise:!!v.raise,end,
          total:timed ? Math.max(seconds, c.timed ? c.total : 0) : +v.total};
        if (timed) rec.left = same ? Math.max(1,remaining(c)) : seconds;
        else rec.marks = +v.marks;
        change(() => {
          if (old) table.clocks[table.clocks.indexOf(old)] = rec;
          else table.clocks.push(rec);
          if (!timed && rec.marks === rec.total) toast(Campaign.finish(table,table.clocks.indexOf(rec)));
        },'','clocks');
        if (!old) $('#clocks').scrollTop = $('#clocks').scrollHeight;
      },old && ['移除',() => change(() => table.clocks.splice(table.clocks.indexOf(old),1),'倒计时已移除','clocks')],'clock');
    form.clock = old;
    const f = form.elements;
    function update() {
      const timed = f.type.value === 'seconds';
      $('#stepFields').hidden = timed;
      $('#timeFields').hidden = f.paused.closest('label').hidden = !timed;
      f.min.disabled = f.sec.disabled = !timed;
      f.total.disabled = f.marks.disabled = timed;
      f.marks.max = f.total.value;
      updateSteppers(form);
      const preview = form.querySelector('.clock-preview');
      const total = clamp(parseInt(f.total.value) || 1,1,60);
      const marks = clamp(parseInt(f.marks.value) || 0,0,total);
      preview.hidden = timed;
      preview.innerHTML = `<span>${ring({total},marks)}</span><div><b>${marks === total ? '保存后完成' : marks + ' / ' + total + ' 格'}</b>
        <div>${[4,6,8,10,12].map(n=>btn('set-total',n+' 格',n,'',`data-total="${n}" aria-pressed="${total===n}"`)).join('')}</div></div>`;
    }
    form.querySelector('.clock-preview').onclick = e => {
      const target = e.target.closest('[data-total]');
      if (!target) return;
      f.total.value = target.dataset.total;
      f.marks.value = Math.min(+f.marks.value,+f.total.value);
      update();
    };
    f.total.oninput = f.marks.oninput = update;
    f.type.onchange = update;
    form.querySelectorAll('.presets button').forEach((b,i) => b.onclick = () => {
      f.name.value = b.textContent;
      f.raise.checked = true;
      f.total.value = i ? 6 : 4;
      f.marks.value = 0;
      f.type.value = 'steps';
      update();
    });
    update();
  }
  async function convert(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1900 / Math.max(bitmap.width,bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width*scale));
    canvas.height = Math.max(1, Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/webp',.92);
  }

  function roster(start) {
    openRoster({
      table, modal, sheet, change, focusBattle:focusPlayer, characterButton, openStudio, links,
      canReadPlayer, readCurrentPlayer, resources, photoStyle, convert, btn, esc, numInput, check,
      start, saveCards(cards) {
        table.hostCards = cards;
        db?.save(table);
        return !!db && !storageError;
      }
    });
  }
  function actorSheet(key,n) {
    const p = structuredClone(actorAt(key,n));
    const sliders = ['zoom','x','y'].map((k,i) => `<label>${['缩放','水平','垂直'][i]}<input type="range" name="${k}" min="${i ? 0 : 100}" max="${i ? 100 : 250}" value="${p[k]}"></label>`).join('');
    const fields = resources(key).map(([icon,name,color],i) =>
      `<div class="resource" ${p.adversary && i !== 0 && i !== 2 ? 'hidden' : ''} style="color:${color}"><span>${glyph(icon)} ${name}</span>
        ${numInput('v'+i,p.values[i][0],0,999,name)} / ${numInput('m'+i,p.values[i][1],Campaign.minLimit(key === 'enemy',i),Campaign.maxLimit(p,i),name+'上限')}</div>`).join('');
    const form = sheet(key === 'player' ? '玩家设定' : '敌人设定',
      `<div class="actor-config"><div><label class="crop"><i class="crop-window"><img alt="立绘预览"></i><span>${glyph('image')} 上传立绘</span>
      <input type="file" name="file" accept="image/*" aria-label="上传立绘"></label>
      ${btn('original','移除立绘','移除立绘','original')}</div>
      <div>${nameInput(p.name,'姓名')}${sliders}${check('fit','显示完整图片',p.fit)}</div></div>
      <div class="resources">${fields}</div>
      ${p.adversary ? '<div class="actor-reference">'+hostCardPreview(HostCards.fromActor(p),esc)+'</div>' : ''}`,'保存',(_,v) => {
        p.name = v.name.trim();
        p.values.forEach((_,i) => {
          const max = +v['m'+i];
          if (+v['v'+i] > max) throw Error('当前' + resources(key)[i][1] + '不能超过上限');
          p.values[i] = [+v['v'+i],max];
        });
        if (p.adversary) p.adversary = HostCards.fromActor(p);
        change(() => { Object.assign(actorAt(key,n),p); });
      },null,'actor');
    const f = form.elements, img = form.querySelector('img');
    const frame = document.querySelector(`.${key}[data-pos="${n}"] .photo`);
    img.parentElement.style.width = Math.min(100,150 * frame.clientWidth/frame.clientHeight) + '%';
    const paint = () => {
      for (const k of ['x','y','zoom']) p[k] = +f[k].value;
      p.fit = f.fit.checked;
      photoStyle(img,p);
      form.querySelector('.original').disabled = !p.art;
      for (const k of ['x','y','zoom','fit']) f[k].disabled = !p.art;
    };
    const reset = data => {
      p.art = data;
      f.fit.checked = false;
      f.x.value = f.y.value = 50;
      f.zoom.value = 100;
      paint();
    };
    const submit = form.querySelector('[type=submit]');
    form.querySelector('.original').onclick = () => { f.file.value = ''; reset(''); };
    f.file.onchange = async () => {
      if (!f.file.files.length) return;
      submit.disabled = true;
      try { reset(await convert(f.file.files[0])); form.querySelector('.message').textContent = ''; }
      catch { form.querySelector('.message').textContent = '图片读取失败，请换一张图片'; }
      finally { submit.disabled = false; }
    };
    for (const k of ['x','y','zoom','fit']) f[k].oninput = paint;
    paint();
  }

  function give(selectedId) {
    const choices = library.store().cards.filter(card => library.visibleCard(card) && card.mode !== 'gun');
    if (!choices.length) {
      sheet('守护神恩惠','<p>卡库中还没有可发放的领域卡。</p>','打开卡牌工坊',showEditor);
      return;
    }
    const rows = choices.map((card,i) => `<option value="${i}" ${selectedId === card.id ? 'selected' : ''}>${esc(card.title || '未命名')} · ${card.mode === 'dlh' ? library.tierLabel(card.dlhTier,true) : '装备'}</option>`).join('');
    const form = sheet('向全队发放守护神恩惠',
      `<div class="issue"><canvas aria-label="卡面预览"></canvas><div>
      <label>卡片<select name="index">${rows}</select></label>
      ${stepper('count',1,1,999,'发放次数')}
      ${btn('to-editor','卡牌工坊',glyph('cards') + ' 卡牌工坊','original')}</div></div>`,
      '发放',(_,v) => {
        const card = structuredClone(choices[+v.index]);
        const next = table.hand.map(h => ({...h}));
        const index = Campaign.grant(next,card,+v.count);
        change(() => {
          table.hand = next;
          page = Math.floor(index / pageSize());
        },'全队获得恩惠','hand');
      },null,'issue');
    const select = form.elements.index;
    const update = () => {
      const canvas = document.createElement('canvas');
      form.querySelector('canvas').replaceWith(canvas);
      library.preview(canvas, choices[+select.value]);
    };
    form.querySelector('.original').onclick = showEditor;
    select.onchange = update;
    update();
  }
  function showEditor() {
    modal.close();
    setMenu(false);
    desk.hidden = true;
    library.openWorkshop();
    tilt.sync();
  }
  function setupStudio() {
    const stage = studio.querySelector('.sheet-stage'), frame = stage.querySelector('iframe');
    const close = $('#leaveStudio');
    const retry = stage.querySelector('.sheet-retry');
    const logo = new Image();
    logo.onload = () => {
      characterButton.hidden = false;
      for (const el of modal.querySelectorAll('.bring-sheet')) el.hidden=false;
      const button = $('.player-tools [data-do=characters]');
      if (button) button.hidden = false;
      for (const row of modal.querySelectorAll('.connect-row')) row.hidden = false;
    };
    logo.src = new URL('dlht.png',new URL(frame.dataset.src,document.baseURI)).href;
    let startupTimer, loaded;
    function load() {
      if (canReadPlayer) return Promise.resolve();
      if (loaded) return loaded;
      loaded = new Promise((resolve,reject) => {
        function finish(error) {
          clearTimeout(timer);
          window.removeEventListener('message',ready);
          loaded = null;
          if (error) reject(error); else resolve();
        }
        function ready(e) {
          if (e.source === frame.contentWindow && e.data === 'dlht:sheet' && canReadPlayer) finish();
        }
        const timer = setTimeout(()=>finish(Error('车卡器未就绪，请在人物档案页重试')),12000);
        window.addEventListener('message',ready);
        if (!frame.hasAttribute('src') || !retry.hidden) start();
        else if (frame.dataset.other) setTimeout(()=>finish(Error('请先返回车卡器的人物档案页')),0);
      });
      return loaded;
    }
    links = connectSheets({
      frame, load, players:()=>table.players,
      save:committed=>db?.save(table,committed),status:showLinkStatus,toast
    });
    function start() {
      canReadPlayer = false;
      delete frame.dataset.other;
      stage.setAttribute('aria-busy','true');
      frame.inert = true;
      stage.querySelector('.sheet-city').src = art.background;
      stage.querySelector('.sheet-seal').innerHTML = occultSeal();
      for (const card of stage.querySelectorAll('.sheet-stack img')) card.src = window.__DL_ASSETS__.cardback;
      clearTimeout(startupTimer);
      retry.hidden = true;
      startupTimer = setTimeout(() => { retry.hidden = false; },12000);
      frame.src = frame.dataset.src;
    }
    retry.querySelector('button').onclick = start;
    function leave() {
      desk.hidden = false;
      studio.close();
      document.title = modal.open && modal.dataset.kind==='roster' ? '主持人 · 异锁之心' : '异锁之心 · Deadlock Heart';
      tilt.sync();
      updateArrows();
      if (room.guest) {
        if (canReadPlayer) room.fromSheet();
      } else if (!modal.open) {
        characterButton.focus({preventScroll:true});
        if (canReadPlayer) refreshLinked();
      }
    }
    close.onclick = leave;
    studio.oncancel = e => { e.preventDefault(); leave(); };
    window.addEventListener('message',e => {
      if (e.source !== frame.contentWindow) return;
      if (location.protocol !== 'file:' && e.origin !== location.origin) return;
      if (e.data === 'dlht:sheet') syncPatron();
      if (e.data === 'dlht:painted' || e.data === 'dlht:other') {
        clearTimeout(startupTimer);
        retry.hidden = true;
        stage.removeAttribute('aria-busy');
        frame.inert = false;
      }
      if (e.data !== 'dlht:sheet' && e.data !== 'dlht:other') return;
      canReadPlayer = e.data === 'dlht:sheet';
      if (canReadPlayer) delete frame.dataset.other;
      else frame.dataset.other = 'true';
      const read = $('.player-tools [data-do=read-player]');
      if (read) read.hidden = !canReadPlayer;
    });
    return function open() {
      setMenu(false);
      desk.hidden = true;
      tilt.sync();
      studio.showModal();
      document.title = '车卡器 · 异锁之心';
      if (!frame.hasAttribute('src') || !retry.hidden) start();
    };
  }
  async function readCurrentPlayer() {
    return (await links.request('read')).player;
  }
  async function refreshLinked() {
    const rows = table.players.filter(p=>p.link && !p.link.dirty);
    if (!rows.length) return;
    const original = table;
    const before = structuredClone(rows);
    const snapshots = await Promise.allSettled(rows.map(p=>links.read(p.link.id)));
    if (table !== original || studio.open || modal.open) return;
    const updates = [];
    snapshots.forEach((result,i)=>{
      const p = rows[i], start = before[i];
      if (result.status !== 'fulfilled') {
        toast(start.name+' · '+result.reason.message);
        return;
      }
      const next = result.value;
      if (!table.players.includes(p) || p.link?.id !== start.link.id || p.link.dirty) return;
      if (JSON.stringify([p.values,p.weapons]) !== JSON.stringify([start.values,start.weapons])) return;
      if (JSON.stringify([p.values,p.weapons,p.link.name]) !== JSON.stringify([next.values,next.weapons,next.link.name]))
        updates.push([p,next]);
    });
    if (updates.length) {
      for (const [p,next] of updates) {
        p.values = next.values;
        p.weapons = next.weapons;
        p.link.name = next.link.name;
      }
      // 车卡器外部修改作为新基线，旧桌面快照不能越过它回写。
      history = [];
      db?.save(table);
      draw();
    }
  }
  function confirmTable(next, extra, onSave) {
    const notice=next.room?'将恢复房间「'+esc(next.room.name)+'」及原有座位，并自动联机。':table.room?'当前联机房间将解散，旧邀请将失效。':'';
    sheet('更换桌面',`<p>${extra}将替换当前桌面，已有卡片库会保留。${notice}</p>`,'确定',() => {
      onSave?.();
      next.hostCards = HostCards.merge(table.hostCards,next.hostCards);
      change(() => { table = next; page = 0; },'桌面已更新','replace');
      if (next.room || history.at(-1)?.room) history=[];
      tick();
    });
  }
  function backup(privateCopy=false) {
    const {room:privateRoom,...snapshot}=table;
    const payload = {format:privateCopy?'DLH-ROOM-1':'DLH-1', table:privateCopy?table:snapshot, library:library.library()};
    const prefix=privateCopy?'异锁之心-主持私密备份-':'异锁之心-';
    library.download(new Blob([JSON.stringify(payload)],{type:'application/json'}),prefix + new Date().toISOString().slice(0,10) + '.json');
  }
  function restore() {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.onchange = async () => {
      if (!picker.files[0]) return;
      try {
        const data = JSON.parse(await picker.files[0].text());
        if (!['DLH-1','DLH-ROOM-1'].includes(data.format) || !Array.isArray(data.library?.cards)) throw Error('请选择桌面备份');
        const next = Campaign.validated(data.table);
        if (data.format==='DLH-ROOM-1') RoomState.checkBackup(next);
        else delete next.room;
        data.library.cards.forEach(library.readCard);
        confirmTable(next,'合并 ' + data.library.cards.length + ' 张卡，导入备份',() => library.mergeLibrary(data.library));
      } catch { toast('文件无效，请选择桌面与卡库的 JSON 备份'); }
    };
    picker.click();
  }

  function sync(data, conflict) {
    table = data;
    room.synced(structuredClone(table));
    history = [];
    if (modal.open) {
      modal.close();
      toast('桌面在另一窗口发生变更，已刷新');
    } else if (conflict) toast('另一窗口已先修改桌面，请重试');
    draw();
  }
  function fail() {
    storageError = true;
    room.failed();
    $('#gear').classList.add('warning');
    toast('桌面未保存，请通过设置导出备份');
  }
  function displayGuest(next,prev,effect) {
    const first=!prev || !prev.players.some(p=>p.seat);
    conditions.refresh(next,prev);
    desk.classList.remove('no-view');
    const index=effect?.index;
    if (!first && Number.isInteger(index) && prev.hand[index]) useBoon(index,effect.by,false,next,effect.at);
    else {
      table=next;
      if (first || !RoomState.equal(prev.hand,next.hand)) drawHand();
    }
    if (effect?.roll) toast(effect.roll,null,effect);
    if (first || !RoomState.equal(prev.relations,next.relations)) drawRelations();
    const sides = ['players','enemies'];
    const moved = !first && next.battle && sides.some(key=>next[key].some((p,i)=>p.battlePos!==prev[key][i]?.battlePos));
    const changed = key => !RoomState.equal(next[key],moved ?
      prev[key].map((p,i)=>({...p,battlePos:next[key][i]?.battlePos})) : prev[key]);
    if (first || prev.selected!==next.selected || prev.battle!==next.battle || sides.some(changed) ||
        !RoomState.equal(prev.environments,next.environments)) {
      const selected=$('.mine .stat.adjusting')?.dataset.index;
      drawScene();
      if (selected && room.canAct()) {
        const stat=$('.mine .stat[data-index="'+selected+'"]');
        stat?.classList.add('adjusting');
        stat?.querySelector('.amount').setAttribute('aria-expanded','true');
      }
    } else if (moved) ruler.draw(table,room);
    if (first || prev.battle!==next.battle || moved) requestAnimationFrame(focusPlayer);
    drawHeat();
    drawClocks();
  }
  async function init() {
    room=campaignRoom({
      table:()=>table, change, useBoon, links, toast, display:displayGuest,
      save:()=>{ history=[]; db.save(table); draw(); },
      busy:()=>modal.open && ['roster','actor'].includes(modal.dataset.kind),
      editingSheet:()=>studio.open
    });
    showRoom=roomPanel({room,table:()=>table,desk,modal,sheet,esc,btn,nameInput,characterButton,studio,openStudio,backup,
      canSave:()=>db && !storageError});
    dice=deskDice({desk,room,links,change,table:()=>table,esc,btn,toast,tilt});
    if (room.guest) {
      table=Campaign.fresh();
      desk.classList.add('guest','no-view','spectator');
      for (const el of desk.querySelectorAll('#options [data-do]:not([data-do=room],[data-do=tilt])')) el.hidden=true;
    } else {
      try { db = await Campaign.connect(sync,fail,room.committed); }
      catch { fail(); }
      table = db?.initial || Campaign.fresh(true);
      if (table.room) room.committed(structuredClone(table));
    }
    ready = true;
    if (db) links.commit(table);
    $('#workshop').disabled = false;
    characterButton.disabled = false;
    draw();
    if (table.battle) focusPlayer();
    if (room.guest) room.initGuest();
    else if (!table.room) room.update();
    if (location.hash === '#host' && !desk.hidden) roster();
    if (!reducedMotion.matches) (window.requestIdleCallback || setTimeout)(prepareBoonMask);
    tick();
    setInterval(tick,1000);
    document.addEventListener('visibilitychange', tick);
  }
  desk.addEventListener('click', e => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled || !ready) return;
    const action = b.dataset.do;
    const i = Number(b.closest('[data-index]')?.dataset.index);
    const actor = b.closest('[data-actor]');
    const key = actor?.dataset.actor, n = +actor?.dataset.pos;
    const rel = table.relations[i], clock = table.clocks[i], h = table.hand[i];
    if (!['menu','tilt','toggle-dice'].includes(action)) setMenu(false);
    if (action==='roll') return dice.open();
    if (room.guest) {
      if (action==='conditions') return conditions.view(actorAt(key,n),key==='player'?'players':'enemies',n);
      if (action==='use') {
        if (room.canAct() && b.closest('.hand-slot.flipped')) room.send({type:'use',index:i});
        return;
      }
      if (['adjust','more','less'].includes(action)) {
        if (!room.canAct() || key!=='player' || room.own()!==table.players[n]) return;
        if (action!=='adjust') return room.send({type:'stat',index:i,delta:action==='more'?1:-1});
      } else if (action==='environment') {
        const f=sheet('当前环境',table.environments.map(c=>'<b>'+esc(c.name)+'</b><p>'+esc(c.description)+'</p>').join(''),'完成',()=>{});
        f.querySelector('.cancel').hidden=true;
        return;
      } else if (!['room','menu','tilt','toggle-stats','characters','back','forward','prev','next','view'].includes(action)) return;
    }
    switch (action) {
      case 'toggle-dice': change(()=>{ table.diceEnabled=!table.diceEnabled; },'','dice'); break;
      case 'fear-set': {
        const value=Number(b.dataset.value);
        if (table.diceEnabled && Number.isInteger(value) && value>=1 && value<=12)
          change(()=>{ table.fear=table.fear===value?value-1:value; },'','dice');
        break;
      }
      case 'fear-up':
      case 'fear-down': {
        const next=clamp(table.fear+(action==='fear-up'?1:-1),0,12);
        if (next!==table.fear) change(()=>{ table.fear=next; },'','dice');
        break;
      }
      case 'room': showRoom(); break;
      case 'menu':
        setMenu(menu.hidden);
        if (storageError) fail();
        break;
      case 'battle':
        change(() => { table.battle = !table.battle; },'','scene');
        focusPlayer();
        break;
      case 'toggle-stats': toggleStats(); break;
      case 'tilt':
        tilt.toggle().then(enabled => { if (enabled) setMenu(false); });
        break;
      case 'actor': actorSheet(key,n); break;
      case 'conditions': {
        const team = key==='player' ? visiblePlayers() : table.enemies.slice(0,table.enemyCount);
        conditions.edit(team[n],e.target.closest('[data-mark]')?.dataset.mark,actor,team);
        break;
      }
      case 'relink': links.retry(table.players[n]); break;
      case 'adjust': {
        const stat = b.closest('.stat');
        const opened = stat.classList.contains('adjusting');
        closeAdjust();
        if (!opened) {
          stat.classList.add('adjusting');
          b.setAttribute('aria-expanded','true');
        }
        break;
      }
      case 'select-player':
        table.selected = n;
        db?.save(table);
        drawScene();
        focusPlayer();
        break;
      case 'roster': roster(); break;
      case 'environment': roster('active'); break;
      case 'back': case 'forward':
        $('#scene').scrollBy({left:$('#scene').clientWidth * (action === 'back' ? -.7 : .7),behavior:'smooth'});
        break;
      case 'more': case 'less': {
        const person = actorAt(key,n), value = person.values[i];
        if (i===0 && action==='more' && person.combatState==='昏迷' && value[0]<value[1]) {
          change(()=>{ value[0]++; delete person.combatState; },person.name+' 已苏醒','scene');
          break;
        }
        change(() => { value[0] = clamp(value[0] + (action === 'more' ? 1 : -1),0,value[1]); },'','stat');
        const stat = b.closest('.stat');
        const [name] = resources(key)[i].slice(1);
        const amount = stat.querySelector('.amount');
        amount.setAttribute('aria-label',name + ' ' + value.join('/'));
        amount.querySelector('strong').firstChild.textContent = value[0];
        stat.querySelector('.stat-title strong').textContent = value.join('/');
        stat.classList.toggle('wide',value[0]>9 && value[1]>9);
        stat.querySelector('[data-do=less]').disabled = !value[0];
        stat.querySelector('[data-do=more]').disabled = value[0] >= value[1];
        break;
      }
      case 'heat':
        if (table.heat !== +b.dataset.n) change(() => { table.heat = +b.dataset.n; },'','heat');
        break;
      case 'rel-list': manageLedger('relations'); break;
      case 'clock-list': manageLedger('clocks'); break;
      case 'rel-add': editRel(); break;
      case 'rel-edit': editRel(i); break;
      case 'rel-down': case 'rel-up':
        if (rel.value === -rel.limit && action === 'rel-down') editRel(i,true);
        else change(() => {
          rel.value += action === 'rel-up' ? 1 : -1;
          updateRelation(b.closest('.relation'));
        },'','relation-step');
        break;
      case 'clock-add': editClock(); break;
      case 'clear-clock':
        if (clock?.completed) change(() => table.clocks.splice(i,1),'倒计时已移除','clocks');
        break;
      case 'clock-edit': if (!clock.completed) editClock(i); break;
      case 'rewind': if (!clock.completed) change(() => { clock.marks = Math.max(0,clock.marks-1); },'','clocks'); break;
      case 'advance':
        if (clock.completed) break;
        change(() => {
          if (!clock.timed) {
            if (++clock.marks >= clock.total) toast(Campaign.finish(table,i));
          } else {
            const seconds = remaining(clock);
            if (!seconds) toast(Campaign.finish(table,i));
            else if (clock.end) { clock.left = seconds; clock.end = 0; }
            else clock.end = Date.now() + seconds*1000;
          }
        },'','clocks');
        break;
      case 'view': turnBoon(b.closest('.hand-slot'),e); break;
      case 'grant': give(); break;
      case 'use': if (b.closest('.hand-slot.flipped')) useBoon(i,null,!e.detail); break;
      case 'manage':
        sheet('调整恩惠',stepper('count',h.count,1,Math.max(999,h.count),'剩余次数','',h.card.title+' · 剩余次数'),
          '保存',(_,v) => change(() => { h.count = +v.count; },'','hand'),
          ['归还',() => change(() => table.hand.splice(i,1),'恩惠已归还','hand')]);
        break;
      case 'next': case 'prev': page = page + (action === 'next' ? 1 : -1); drawHand(); break;
      case 'editor': showEditor(); break;
      case 'characters': openStudio(); break;
      case 'undo': undo(); break;
      case 'new': confirmTable(Campaign.fresh(),'新战役'); break;
      case 'demo': confirmTable(Campaign.fresh(true),'示例'); break;
      case 'backup': backup(); break;
      case 'restore': restore(); break;
    }
  });
  document.addEventListener('pointerdown',e => {
    if (!e.target.closest('.adjusting')) closeAdjust();
    if (!e.target.closest('.toolbar')) setMenu(false);
    if (!e.target.closest('.hand-slot.up')) lower($('.hand-slot.up'));
  });
  document.addEventListener('keydown',e => {
    if (!ready || desk.hidden || modal.open || $('#diceDialog').open) return;
    if (e.key.toLowerCase() === 'h' && !e.repeat && !e.isComposing &&
        !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey &&
        !e.target.closest('input,textarea,select,[contenteditable]')) {
      e.preventDefault();
      toggleStats();
    }
    if (e.key === 'Escape') { closeAdjust(); setMenu(false); lower($('.hand-slot.up')); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });
  modal.addEventListener('click',e => { if (e.target === modal) modal.close(); });
  let resizePending = false;
  function resizeDesk() {
    resizePending = false;
    if (onStage() > 8) drawScene();
    drawHand();
    updateArrows();
  }
  window.addEventListener('return-table',e => {
    editor.hidden = true;
    desk.hidden = false;
    if (resizePending && ready) resizeDesk();
    else if (ready) updateArrows();
    tilt.sync();
    document.title = '异锁之心 · Deadlock Heart';
    if (e.detail) give(e.detail);
  });
  window.addEventListener('resize',() => {
    clearTimeout(previewId);
    previewId = setTimeout(() => {
      if (!ready) return;
      if (!editor.hidden) resizePending = true;
      else resizeDesk();
    },100);
  });
  setup();
  window.addEventListener('library-ready',init,{once:true});
})();

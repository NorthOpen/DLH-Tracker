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
  const menuItems = [
    ['undo','undo','撤销上一步'], ['backup','down','备份桌面与卡库'],
    ['restore','up','导入备份'], ['new','star','新建战役'], ['demo','eye','载入示例桌面']
  ];
  let table, db, history = [], page = 0, previewId, storageError = false;
  let ready = false;
  // 各个桌面窗口独立控制显示，主持人和投屏可以使用不同视图。
  const statsKey = 'dlh.hideStats.' + location.pathname;
  let tilt;
  function setStatsHidden(hidden) {
    desk.classList.toggle('hide-stats',hidden);
    const toggle = $('#statsToggle');
    const label = (hidden ? '显示' : '隐藏') + '玩家与敌方数值';
    toggle.setAttribute('aria-label',label);
    toggle.title = label + ' (H)';
  }
  function toggleStats() {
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
    setupStudio();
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
      menuItems.map(([a,i,n]) => btn(a,n,glyph(i) + n)).join('') +
      '<a href="https://banque.ltd/projects/deadlockheart/#战役机制" rel="noopener noreferrer" target="_blank">异锁之心 · 战役规则 ↗</a>';
    tilt = bindDeskTilt(desk,menu,modal,toast);
    for (const [key,name,icon] of [['rel','关系轴','relations'],['clock','倒计时','hourglass']]) {
      $('#' + key + 'Head').innerHTML = '<h2>' + btn(key+'-list','管理全部'+name,
        glyph(icon) + name + glyph('list'),'open-ledger') + '</h2>' + line + add(key+'-add','新增'+name);
    }
    $('#scene').addEventListener('scroll',updateArrows,{passive:true});
  }
  function setMenu(show) {
    menu.hidden = !show;
    tilt.sync();
    $('#gear').setAttribute('aria-expanded', show);
    $('[data-do="undo"]').disabled = !history.length;
  }
  function change(mutator, message, scope = 'all') {
    history.push(structuredClone(table));
    if (history.length > 25) history.shift();
    mutator();
    db?.save(table);
    draw(scope);
    if (message) toast(message);
  }
  function undo() {
    if (!history.length) return;
    table = history.pop();
    for (const c of table.clocks) {
      if (c.end && !remaining(c)) { c.end = 0; c.left = 1; }
    }
    db?.save(table);
    draw();
    toast('已撤销');
  }
  function draw(scope = 'all') {
    const all = scope === 'all';
    if (all || scope === 'clocks' || scope === 'heat') drawHeat();
    if (all || scope === 'scene') drawScene();
    if (all || scope === 'relations') drawRelations();
    if (all || scope === 'clocks') drawClocks();
    if (all || scope === 'hand') drawHand();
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
    $('#relations').innerHTML = table.relations.map((r,i) => {
      const dots = Array.from({length:r.limit * 2 + 1}, (_,j) => {
        const n = j - r.limit;
        const active = n >= Math.min(0,r.value) && n <= Math.max(r.value,0);
        return `<i class="${active ? 'on ' : ''}${n === r.value ? 'now ' : ''}${!n ? 'origin' : ''}"></i>`;
      }).join('');
      const side = r.hostile || r.value < 0 ? 'bad' : r.value > 0 ? 'good' : '';
      return `<div class="relation item ${side} ${r.hostile ? 'hostile' : ''}" data-index="${i}">
        ${btn('rel-edit','编辑关系 · ' + r.name,`<span class="crest">${glyph(r.icon)}</span>
        <span class="who"><b>${esc(r.name)}</b><span class="dots">${dots}</span></span>
        <strong>${r.hostile ? '敌对' : label(r.value)}</strong>`,'read-rel')}
        ${r.hostile ? '' : `<div class="steps">${pair('rel-down','rel-up','降低关系','提升关系',[false,r.value === r.limit])}</div>`}
      </div>`;
    }).join('') || btn('rel-add','新增关系轴','＋ 添加势力','empty');
  }
  function ring(clock,amount) {
    const total = clock.timed ? 12 : clock.total;
    const active = clock.timed ? Math.ceil(amount / clock.total * total) : amount;
    const gap = total > 30 ? 0.5 : Math.min(1.7,25/total);
    const dash = 100/total - gap;
    const circle = `<circle r="26" cx="32" cy="32" pathLength="100" stroke-dasharray="${dash} ${gap}"`;
    return `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g fill="none" stroke-width="6.3" transform="rotate(${-90 + gap * 1.8} 32 32)">
        ${circle} stroke="#efe1c538"/><circle r="26" cx="32" cy="32" pathLength="100" stroke="currentColor"
        stroke-dasharray="${Array(active).fill(dash + ' ' + gap).join(' ')} 0 100"/>
        <circle r="20.5" cx="32" cy="32" stroke-width="1" opacity=".55" stroke="currentColor"/>
      </g></svg>`;
  }
  function drawClocks() {
    $('#clocks').innerHTML = table.clocks.map((c,i) => {
      const amount = c.timed ? remaining(c) : c.marks;
      return `<div class="clock item tone-${i%3}" data-index="${i}">
        ${btn('advance',c.timed ? (c.end ? '暂停' : '继续') : '标记一格', ring(c,amount) + (c.timed ? glyph(c.end ? 'pause' : 'play') : `<strong>${amount}</strong>`),'dial')}
        ${btn('clock-edit','编辑倒计时 · ' + c.name,`<b>${esc(c.name)}</b>
          <span class="remaining">${c.timed ? time(amount) : `已标记 <em>${amount}</em> / ${c.total} 格`}${c.raise ? glyph('flame') : ''}</span>`,'read-clock')}
        ${c.timed ? '' : `<div class="steps">${pair('rewind','advance','撤回标记','标记一格',[!amount,false])}</div>`}
      </div>`;
    }).join('') || btn('clock-add','新增倒计时','＋ 开始倒计时','empty');
  }
  function tick() {
    if (!ready) return;
    const over = [];
    table.clocks.forEach((c,i) => {
      if (!c.end) return;
      const left = remaining(c);
      if (left === 0) over.unshift(i);
      else {
        const clock = $('#clocks').children[i];
        clock.querySelector('.remaining').firstChild.textContent = time(left);
        clock.querySelector('svg').outerHTML = ring(c,left);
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
  function drawScene() {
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
      const stats = resources(key).map(([icon,name,color],i) => {
        const [current,max] = p.values[i];
        return `<div class="stat${max > 9 && current > 9 ? ' wide' : ''}" style="--stat:${color}" data-index="${i}">
          ${btn('actor',name + ' ' + current + '/' + max, glyph(icon) + `<strong>${current}<small>/${max}</small></strong>`,'amount')}
          <div class="steps">${pair('less','more','减少' + name,'增加' + name,[!current,current >= max])}</div>
          <span class="stat-title">${name}</span>
        </div>`;
      }).join('');
      const offset = (2*j - count + 1) / Math.max(count-1,1);
      const angle = offset < 0 ? 'out-left' : 'out-right';
      const frame = art.frames[j % art.frames.length];
      const split = battle && j === players.length;
      const switchPlayer = isPlayer && !selected;
      return `<article class="actor ${key} ${angle} ${selected ? 'chosen' : ''} ${split ? 'split' : ''}" data-actor="${key}" data-pos="${n}"
          style="--distance:${Math.abs(offset)}">
        ${split ? battleSeal() : ''}
        <div class="paper"><div class="photo"><img draggable="false" alt="${esc(p.name)}"></div>${frame}</div>
        ${btn(switchPlayer ? 'select-player' : 'actor',switchPlayer ? '选中玩家 · ' + p.name : '编辑' + who + ' · 上传立绘',
          '<span class="upload">' + (switchPlayer ? glyph('star') + ' 选中' : glyph('image') + ' 立绘') + '</span>','portrait-hit')}
        <span class="ribbon">${glyph(isPlayer ? 'star' : 'skull')}<span>${who}</span></span>
        ${btn('actor','编辑' + who + ' · ' + p.name,`<b>${esc(p.name)}</b>${glyph('edit')}`,'actor-name')}
        <div class="stats">${stats}</div>
      </article>`;
    }).join('');
    for (const [j,node] of [...scene.children].entries()) {
      photoStyle(node.querySelector('img'),shown[j]);
    }
    scene.scrollLeft = previousScroll;
    updateArrows();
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
  function focusBattle() {
    const sc = $('#scene'), split = sc.querySelector('.split');
    if (split && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = split.offsetLeft - sc.clientWidth / 2;
    else focusPlayer();
  }

  const handArt = new WeakMap();
  function pageSize() { return window.innerWidth <= 600 ? 2 : window.innerWidth <= 900 ? 4 : 5; }
  function drawHand() {
    $('#hand').classList.toggle('empty-hand',!table.hand.length);
    $('#patron').innerHTML = line + btn('grant','向全队发放守护神恩惠', glyph('eye') + '<b>守护神恩惠</b>' + glyph('plus')) + line;
    const size = pageSize(), pages = Math.ceil(table.hand.length/size);
    page = clamp(page,0,Math.max(0,pages-1));
    const start = page * size;
    const batch = table.hand.slice(start,start+size);

    $('#fan').innerHTML = (pages > 1 ? btn('prev','上一组','‹','arrow') : '') +
      batch.map(({card,count},j) => {
        const i = j + start, d = j - (batch.length - 1)/2;
        return `<div class="hand-slot" data-index="${i}" style="--drop:${d*d*0.18}vh">
          <div class="lift">
            ${btn('view','查看 ' + (card.title || '未命名') + ' · ' + count + ' 次',`<strong>×${count}</strong>`,'card-top','aria-expanded="false"')}
            <div class="card-action" inert>
              ${btn('manage','调整次数或归还','×' + count + ' ' + glyph('edit'))}
              ${btn('use','使用一次','使用一次','primary')}
            </div>
          </div>
        </div>`;
      }).join('') + (pages > 1 ? btn('next','下一组','›','arrow') : '');
    document.querySelectorAll('.hand-slot').forEach(node => {
      const card = table.hand[node.dataset.index].card;
      const button = node.querySelector('.card-top');
      // 直接复用卡片制作器的整张画布。收起和翻开只改变同一张卡的位置及颜色。
      let canvas = handArt.get(card);
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.setAttribute('aria-label',card.title || '未命名');
        handArt.set(card,canvas);
        library.preview(canvas,card).catch(() => {
          handArt.delete(card);
          button.prepend(document.createTextNode(card.title || '未命名'));
          toast('无法绘制卡面');
        });
      }
      button.prepend(canvas);
      node.addEventListener('pointerenter',e => { if (e.pointerType === 'mouse') lift(node); });
      node.addEventListener('pointerleave',e => { if (e.pointerType === 'mouse' && !node.classList.contains('pinned')) lower(node); });
      node.addEventListener('focusout', e => { if (!node.contains(e.relatedTarget)) lower(node); });
    });
  }
  function lower(node) {
    if (!node) return;
    node.classList.remove('pinned','up');
    node.querySelector('.card-top').setAttribute('aria-expanded','false');
    node.querySelector('.card-action').inert = true;
    node.style.removeProperty('--shift');
  }
  function lift(node) {
    if (!node || node.classList.contains('up')) return;
    lower($('.hand-slot.up'));
    const slot = node.getBoundingClientRect();
    const width = Math.min(innerHeight*.41,innerWidth*.78);
    const left = (slot.left + slot.right - width) / 2;
    node.style.setProperty('--shift',clamp(left,10,innerWidth-10-width)-left+'px');
    node.classList.add('up');
    node.querySelector('.card-top').setAttribute('aria-expanded','true');
    node.querySelector('.card-action').inert = false;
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
    const form = modal.querySelector('form');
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
    const stepper = (name,n,min,max,label) => `<div class="ledger-step">
      ${btn('decrement','减少'+label,glyph('minus'))}
      ${numInput(name,n,min,max,label)}
      ${btn('increment','增加'+label,glyph('plus'))}</div>`;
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
      const input = name => row.elements.namedItem(name);
      const control = id => row.querySelector('[data-do="'+id+'"]');
      if (!clocks) {
        let icon = c.icon;
        controls.innerHTML = `<label>范围<select name="limit"><option value="3">±3</option>
          <option value="5" ${c.limit===5?'selected':''}>±5</option></select></label>
          <div><span>关系值</span>${stepper('value',c.value,-c.limit,c.limit,'关系值')}</div>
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
          control('decrement').disabled = hostile || +n.value <= -limit;
          control('increment').disabled = hostile || +n.value >= limit;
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
          <div class="step-only"><span>已标记</span>${stepper('marks',c.marks || 0,0,60,'已标记')}</div>
          <label class="step-only">总格数${numInput('total',c.timed?4:c.total,1,60,'总格数')}</label>
          <label class="time-only">分${numInput('min',Math.floor(start/60),0,5999,'剩余分钟')}</label>
          <label class="time-only">秒${numInput('sec',start%60,0,59,'剩余秒')}</label>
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
          control('decrement').disabled = !marks;
          control('increment').disabled = marks >= total;
          row.classList.toggle('complete',!live && total > 0 && marks === total);
          badge.textContent = live ? time(edited || !c.timed ? seconds() : remaining(c)) :
            (marks === total && total ? '已满' : marks + ' / ' + total);
          row.style.setProperty('--progress',(live ? 0 : clamp(marks/(total || 1),0,1)*100)+'%');
        };
        for (const k of ['min','sec']) input(k).oninput = () => { edited = true; };
        row.tick = () => {
          if (original && !table.clocks.includes(original)) {
            row.remove();
            message.textContent = original.name + ' 已到期并结算';
            refresh();
          } else if (isTime() && c.end && !edited) {
            const left = remaining(c);
            badge.textContent = time(left);
            if (![input('min'),input('sec')].includes(document.activeElement)) {
              input('min').value = Math.floor(left/60);
              input('sec').value = left%60;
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
        case 'increment': case 'decrement': {
          const n = row.querySelector('.ledger-step input');
          if (action === 'increment') n.stepUp(); else n.stepDown();
          row.update();
          return;
        }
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
            if (c.timed ? !c.left : c.marks === c.total) done.push(Campaign.finish(table,i));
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
    if (clocks) form.refreshClocks = () => rows().forEach(row => row.tick());
  }
  function editRel(index, atLimit = false) {
    const old = table.relations[index];
    const r = old || {name:'',icon:'anchor',limit:3,value:0};
    const icons = emblemGroups.map(([title,group]) => `<fieldset><legend>${title}</legend><div>${group.map(([key,name]) =>
      `<label title="${name}"><input type="radio" name="icon" value="${key}" aria-label="${name}" ${key === r.icon ? 'checked' : ''}><span>${glyph(key)}</span></label>`).join('')}</div></fieldset>`).join('');
    const form = sheet(old ? '调整关系轴' : '新增关系轴',
      nameInput(r.name,'势力或人物') + `<div class="picker">${icons}</div>
      <div class="cols">
        <label>范围<select name="limit"><option value="3">−3 至 +3</option><option value="5" ${r.limit===5 ? 'selected' : ''}>−5 至 +5</option></select></label>
        <label>关系值${numInput('value',r.value,-r.limit,r.limit,'关系值')}</label>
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
      },old && ['移除',() => change(() => table.relations.splice(index,1),'关系轴已移除','relations')]);
    const fields = form.elements;
    function update() {
      const limit = +fields.limit.value;
      fields.value.min = -limit;
      fields.value.max = limit;
      fields.value.value = clamp(+fields.value.value,-limit,limit);
      fields.plot.closest('label').hidden = !fields.hostile.checked;
      fields.value.readOnly = fields.hostile.checked;
    }
    fields.limit.onchange = fields.hostile.onchange = update;
    update();
  }
  function editClock(index) {
    const old = table.clocks[index];
    const c = old || {name:'',total:4,marks:0,raise:false,timed:false,end:0};
    const left = c.timed ? Math.max(1,remaining(c)) : 0;
    const form = sheet(old ? '调整倒计时' : '新增倒计时',
      nameInput(c.name) + (!old ? '<div class="presets"><button type="button">警局取证</button><button type="button">幕后黑手</button></div>' : '') +
      `<label>推进方式<select name="type"><option value="steps">标记推进</option><option value="seconds" ${c.timed ? 'selected' : ''}>实时计时</option></select></label>
      <div class="cols" id="stepFields">
        <label>总格数${numInput('total',c.timed ? 4 : c.total,1,60,'总格数')}</label>
        <label>已标记${numInput('marks',c.timed ? 0 : c.marks,0,60,'已标记')}</label>
      </div>
      <div class="cols" id="timeFields">
        <label>剩余分钟${numInput('min',c.timed ? Math.floor(left / 60) : 5,0,5999,'剩余分钟')}</label>
        <label>秒${numInput('sec',c.timed ? left % 60 : 0,0,59,'剩余秒')}</label>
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
    }
    f.total.oninput = update;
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

  function roster() {
    // 编队在草稿中引用成员本身，提交时才把顺序映射为后备名单里的索引。
    const teams = structuredClone([table.players,table.enemies]);
    const active = teams[0][table.selected];
    const squads = table.squads.map(s => ({name:s.name,members:s.members.map(i => teams[1][i])}));
    const counts = [table.playerCount,table.battle ? table.enemyCount : 0];
    const names = ['玩家','敌人'];
    const controls = names.map((name,side) => `<section class="squad" data-side="${side}">
      <div class="squad-size"><b>${glyph(side ? 'skull' : 'star')}${side ? '敌方小队' : '玩家'}</b>${line}
        ${btn('decrease','减少' + name,glyph('minus'))}
        ${numInput('size'+side,counts[side],side ? 0 : 1,32,name+'人数')}
        ${btn('increase','增加' + name,glyph('plus'))}
      </div>
      <div class="squad-list"></div>
      <div class="reserves"></div>
      ${side ? `<div class="formations">
        <div><input type="text" maxlength="30" autocomplete="off" aria-label="编队名称" placeholder="编队名称" name="group">
        ${btn('remember','记住出场顺序','保存编队')}</div>
        <div><select name="formation" aria-label="已存编队"></select>
        ${btn('deploy','部署选中编队','部署') + btn('forget','删除编队，保留成员',glyph('close'))}</div>
      </div>` : `<div class="player-tools">
        ${btn('recruit','新建玩家',glyph('plus')+' 新建玩家','recruit')}
        ${btn('import-player','导入角色',glyph('up')+' 导入角色')}
        <input type="file" accept=".json,application/json" hidden>
        ${btn('characters','车卡器',glyph('dossier')+' 车卡器','',characterButton.hidden ? 'hidden' : '')}
      </div>`}
    </section>`).join('');
    const form = sheet('主持人面板',`<div class="squads">${controls}</div>`,'应用更改',() => {
      if (uploads) return false;
      change(() => {
        [table.players,table.enemies] = teams;
        table.squads = squads.map(s => ({name:s.name,members:s.members.map(p => teams[1].indexOf(p))}));
        table.playerCount = counts[0];
        table.battle = counts[1] > 0;
        if (table.battle) table.enemyCount = counts[1];
        const selected = table.players.indexOf(active);
        table.selected = selected >= 0 && selected < counts[0] ? selected : 0;
      });
      focusBattle();
    },null,'roster');
    const submit = form.querySelector('[type=submit]');
    const notice = form.querySelector('.message');
    const {group,formation} = form.elements;
    let uploads = 0;
    function renderGroups(index = 0) {
      formation.innerHTML = squads.map(({name,members},i) =>
        `<option value="${i}">${esc(name)} · ${members.length} 人</option>`).join('');
      formation.parentElement.hidden = !squads.length;
      formation.selectedIndex = index;
    }
    renderGroups();
    form.querySelectorAll('.squad').forEach((node,side) => {
      const size = node.querySelector('[name^=size]');
      const list = node.querySelector('.squad-list');
      const reserves = node.querySelector('.reserves');
      const team = teams[side];
      const stats = resources(side ? 'enemy' : 'player');
      const prefix = side ? 'e' : 'p';
      const minimum = +size.min, maximum = +size.max;
      const button = key => node.querySelector(`[data-do="${key}"]`);
      function drawTeam(target) {
        const count = counts[side];
        while (team.length < count) team.push(Campaign.actor(!!side,team.length,table.demo));
        button('increase').disabled = count === maximum;
        button('decrease').disabled = count === minimum;
        if (side) button('remember').disabled = !count;
        else {
          button('recruit').disabled = count === maximum;
          button('import-player').disabled = count === maximum;
        }
        list.innerHTML = team.slice(0,count).map((person,i) => {
          const id = prefix + i;
          const title = names[side] + (i+1);
          const fields = stats.map(([icon,name,color],j) => `<div class="quick-stat" style="--stat:${color}">
            <span>${glyph(icon)}${name}</span>
            <div>${numInput(id+'v'+j,person.values[j][0],0,person.values[j][1],title+name)}
            <i>/</i>${numInput(id+'m'+j,person.values[j][1],Campaign.minLimit(side,j),999,title+name+'上限')}</div></div>`).join('');
          return `<div class="member" data-place="${i}">
            <label class="headshot" title="上传立绘"><img alt=""><input type="file" accept="image/*" aria-label="${title}立绘"></label>
            <div class="identity">
              <input type="text" autocomplete="off" name="${id}name" value="${esc(person.name)}" aria-label="${title}姓名" maxlength="36" required pattern=".*\\S.*">
              <div class="row-tools">
                ${btn('earlier','上移','↑','',!i ? 'disabled' : '')}
                ${btn('later','下移','↓','',i+1 === count ? 'disabled' : '')}
                ${side ? btn('copy','复制敌人','复制','',count === maximum ? 'disabled' : '') : ''}
                ${btn('bench','暂时离场','离场','',count === minimum ? 'disabled' : '')}
              </div>
            </div>
            <div class="quick-stats">${fields}</div>
          </div>`;
        }).join('');
        for (const [i,row] of [...list.children].entries()) {
          const person = team[i];
          const img = row.querySelector('img');
          photoStyle(img,person);
          const file = row.querySelector('[type=file]');
          file.onchange = async () => {
            if (!file.files.length) return;
            uploads++;
            submit.disabled = file.disabled = true;
            try {
              const art = await convert(file.files[0]);
              Object.assign(person,{art,x:50,y:50,zoom:100,fit:false});
              const current = list.children[team.indexOf(person)];
              if (current) photoStyle(current.querySelector('img'),person);
              notice.textContent = '';
            } catch { notice.textContent = '无法读取立绘，请换一张图片'; }
            finally { file.disabled = false; submit.disabled = --uploads > 0; }
          };
          const name = row.querySelector('[type=text]');
          name.oninput = () => { person.name = name.value.trim(); };
          row.querySelectorAll('.quick-stat').forEach((field,j) => {
            const [value,max] = field.querySelectorAll('input');
            value.oninput = max.oninput = () => {
              value.max = max.value;
              person.values[j] = [+value.value,+max.value];
            };
          });
        }
        const bench = team.slice(count).map((person,i) =>
          btn('recall','出场 · ' + person.name,'＋ '+esc(person.name),'',`data-index="${i+count}" ${count === maximum ? 'disabled' : ''}`)).join('');
        reserves.innerHTML = (bench ? '<span>候补</span>' + bench : '') +
          (side ? btn('recruit','新建敌人',glyph('plus')+' 新建敌人','recruit',count === maximum ? 'disabled' : '') : '');
        reserves.hidden = !side && !bench;
        if (target !== undefined) list.children[target]?.scrollIntoView({block:'nearest'});
      }
      function setCount(count,target) {
        counts[side] = count;
        size.value = count;
        drawTeam(target);
      }
      const rowsValid = () => [...list.querySelectorAll('input')].every(field => field.reportValidity());
      if (!side) {
        form.appendPlayer = player => {
          const count = counts[0];
          if (count >= maximum) throw Error('玩家已满，请先让一位玩家离场');
          team.splice(count,0,player);
          setCount(count+1,count);
          list.children[count].querySelector('[type=text]').focus({preventScroll:true});
        };
        const picker = node.querySelector('.player-tools input');
        picker.onchange = async () => {
          const file = picker.files[0];
          picker.value = '';
          if (!file) return;
          uploads++;
          submit.disabled = picker.disabled = true;
          try {
            const data = JSON.parse(await file.text());
            if (!Array.isArray(data?.cards)) throw Error('请选择车卡器导出的角色 JSON');
            const player = Campaign.sheetPlayer(data);
            if (!modal.open || !form.isConnected || !rowsValid()) return;
            form.appendPlayer(player);
          } catch (error) {
            notice.textContent = error instanceof SyntaxError ? '请选择车卡器导出的角色 JSON' : error.message;
            notice.scrollIntoView({block:'nearest'});
          } finally {
            picker.disabled = false;
            submit.disabled = --uploads > 0;
          }
        };
      }
      size.oninput = () => {
        if (!size.value || !size.validity.valid) return;
        if (!rowsValid()) { size.value = counts[side]; return; }
        const count = +size.value;
        counts[side] = count;
        drawTeam(count-1);
      };
      node.onclick = event => {
        const b = event.target.closest('button');
        if (!b || !rowsValid()) return;
        const action = b.dataset.do;
        const count = counts[side];
        const i = +b.closest('.member')?.dataset.place;
        notice.textContent = '';
        if (action === 'characters') {
          openStudio();
        } else if (action === 'import-player') {
          node.querySelector('.player-tools input').click();
        } else if (action === 'increase' || action === 'decrease') {
          const n = count + (action === 'increase' ? 1 : -1);
          setCount(n,n-1);
        } else if (action === 'earlier' || action === 'later') {
          const j = i + (action === 'earlier' ? -1 : 1);
          [team[i],team[j]] = [team[j],team[i]];
          drawTeam(j);
        } else if (action === 'bench') {
          team.splice(count-1,0,...team.splice(i,1));
          setCount(count-1);
        } else if (action === 'recall' || action === 'recruit' || action === 'copy') {
          let person;
          if (action === 'copy') {
            person = structuredClone(team[i]);
            person.name = person.name.slice(0,31) + ' ' + (team.length+1);
          } else if (action === 'recall') person = team.splice(+b.dataset.index,1)[0];
          else person = Campaign.actor(!!side,team.length,table.demo);
          team.splice(count,0,person);
          setCount(count+1,count);
        } else if (action === 'remember') {
          const name = group.value.trim();
          if (!name) { group.focus(); notice.textContent = '请填写编队名称'; return; }
          if (squads.some(s => s.name === name)) { group.focus(); notice.textContent = '编队已存在，换个名称或先删除旧编队'; return; }
          squads.push({name,members:team.slice(0,count)});
          renderGroups(squads.length-1);
          group.value = '';
        } else if (action === 'deploy') {
          const {members} = squads[formation.selectedIndex];
          const bench = team.filter(p => !members.includes(p));
          team.splice(0,team.length,...members,...bench);
          setCount(members.length,0);
        } else if (action === 'forget') {
          squads.splice(formation.selectedIndex,1);
          renderGroups();
        }
      };
      drawTeam();
    });
    return form;
  }
  function actorSheet(key,n) {
    const p = structuredClone(actorAt(key,n));
    const sliders = ['zoom','x','y'].map((k,i) => `<label>${['缩放','水平','垂直'][i]}<input type="range" name="${k}" min="${i ? 0 : 100}" max="${i ? 100 : 250}" value="${p[k]}"></label>`).join('');
    const fields = resources(key).map(([icon,name,color],i) =>
      `<div class="resource" style="color:${color}"><span>${glyph(icon)} ${name}</span>
        ${numInput('v'+i,p.values[i][0],0,999,name)} / ${numInput('m'+i,p.values[i][1],Campaign.minLimit(key === 'enemy',i),999,name+'上限')}</div>`).join('');
    const form = sheet(key === 'player' ? '玩家设定' : '敌人设定',
      `<div class="actor-config"><div><label class="crop"><i class="crop-window"><img alt="立绘预览"></i><span>${glyph('image')} 上传立绘</span>
      <input type="file" name="file" accept="image/*" aria-label="上传立绘"></label>
      ${btn('original','移除立绘','移除立绘','original')}</div>
      <div>${nameInput(p.name,'姓名')}${sliders}${check('fit','显示完整图片',p.fit)}</div></div>
      <div class="resources">${fields}</div>`,'保存',(_,v) => {
        p.name = v.name.trim();
        p.values.forEach((_,i) => {
          const max = +v['m'+i];
          if (+v['v'+i] > max) throw Error('当前' + resources(key)[i][1] + '不能超过上限');
          p.values[i] = [+v['v'+i],max];
        });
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
      <label>发放次数${numInput('count',1,1,999,'发放次数')}</label>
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
    editor.hidden = false;
    tilt.sync();
    document.title = '卡牌工坊 · 异锁之心';
    if (library.store().active >= 0) library.render();
  }
  function openStudio() {
    const frame = studio.querySelector('iframe');
    $('#leaveStudio').textContent = modal.open ? '← 主持人' : '← 桌面';
    setMenu(false);
    desk.hidden = true;
    tilt.sync();
    studio.showModal();
    document.title = '车卡器 · 异锁之心';
    if (!frame.hasAttribute('src')) {
      studio.querySelector('.sheet-city').src = art.background;
      studio.querySelector('.sheet-seal').innerHTML = occultSeal();
      $('#sendPlayer').insertAdjacentHTML('afterbegin',glyph('plus'));
      frame.src = frame.dataset.src;
    }
  }
  function setupStudio() {
    const stage = studio.querySelector('.sheet-stage'), frame = stage.querySelector('iframe');
    const status = stage.querySelector('.sheet-status'), send = $('#sendPlayer');
    const logo = new Image();
    logo.onload = () => {
      characterButton.hidden = false;
      const button = $('.player-tools [data-do=characters]');
      if (button) button.hidden = false;
    };
    logo.src = new URL('dlht.png',new URL(frame.dataset.src,document.baseURI)).href;
    let pending, timer, noticeTimer;
    function message(text) {
      clearTimeout(noticeTimer);
      status.textContent = text;
      status.hidden = !text;
      if (text) noticeTimer = setTimeout(() => { status.hidden = true; },4000);
    }
    function cancelRead() {
      clearTimeout(timer);
      pending?.close();
      pending = null;
      send.disabled = false;
    }
    function leave() {
      if (pending) cancelRead();
      message('');
      desk.hidden = false;
      studio.close();
      document.title = '异锁之心 · Deadlock Heart';
      tilt.sync();
      updateArrows();
      if (!modal.open) characterButton.focus({preventScroll:true});
    }
    $('#leaveStudio').onclick = leave;
    studio.oncancel = e => { e.preventDefault(); leave(); };
    window.addEventListener('message',e => {
      if (e.source !== frame.contentWindow || !['dlht:sheet','dlht:other'].includes(e.data)) return;
      if (location.protocol !== 'file:' && e.origin !== location.origin) return;
      send.hidden = e.data === 'dlht:other';
      send.disabled = !!pending;
    });
    send.onclick = () => {
      if (pending || !studio.open) return;
      const channel = new MessageChannel();
      pending = channel.port1;
      send.disabled = true;
      message('');
      timer = setTimeout(() => {
        cancelRead();
        message('未收到角色，请回到角色表重试');
      },8000);
      pending.onmessage = ({data}) => {
        if (pending !== channel.port1) return;
        cancelRead();
        try {
          if (data.error) throw Error(data.error);
          const player = Campaign.sheetPlayer(data.player);
          const draft = modal.open && modal.querySelector('form');
          if (+(draft ? draft.elements.size0.value : table.playerCount) >= 32)
            throw Error('玩家已满，请先让一位玩家离场');
          leave();
          (draft || roster()).appendPlayer(player);
        } catch (error) { message(error.message); }
      };
      frame.contentWindow.postMessage('dlht:read-player',location.protocol === 'file:' ? '*' : location.origin,[channel.port2]);
    };
  }
  function confirmTable(next, extra, onSave) {
    sheet('更换桌面',`<p>${extra}将替换当前桌面，已有卡片库会保留。</p>`,'确定',() => {
      onSave?.();
      change(() => { table = next; page = 0; },'桌面已更新');
      tick();
    });
  }
  function backup() {
    const payload = {format:'DLH-1', table, library:library.library()};
    library.download(new Blob([JSON.stringify(payload)],{type:'application/json'}),'异锁之心-' + new Date().toISOString().slice(0,10) + '.json');
  }
  function restore() {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.onchange = async () => {
      if (!picker.files[0]) return;
      try {
        const data = JSON.parse(await picker.files[0].text());
        if (data.format !== 'DLH-1' || !Array.isArray(data.library?.cards)) throw Error('请选择桌面备份');
        const next = Campaign.validated(data.table);
        data.library.cards.forEach(library.readCard);
        confirmTable(next,'合并 ' + data.library.cards.length + ' 张卡，导入备份',() => library.mergeLibrary(data.library));
      } catch { toast('文件无效，请选择桌面与卡库的 JSON 备份'); }
    };
    picker.click();
  }

  function sync(data, conflict) {
    table = data;
    history = [];
    if (modal.open) {
      modal.close();
      toast('桌面在另一窗口发生变更，已刷新');
    } else if (conflict) toast('另一窗口已先修改桌面，请重试');
    draw();
  }
  function fail() {
    storageError = true;
    $('#gear').classList.add('warning');
    toast('桌面未保存，请通过设置导出备份');
  }
  async function init() {
    try { db = await Campaign.connect(sync,fail); }
    catch { fail(); }
    table = db?.initial || Campaign.fresh(true);
    ready = true;
    $('#workshop').disabled = false;
    characterButton.disabled = false;
    draw();
    tick();
    setInterval(tick,1000);
    document.addEventListener('visibilitychange', tick);
  }
  desk.addEventListener('click', e => {
    const b = e.target.closest('[data-do]');
    if (!b || !ready) return;
    const action = b.dataset.do;
    const i = Number(b.closest('[data-index]')?.dataset.index);
    const actor = b.closest('[data-actor]');
    const key = actor?.dataset.actor, n = +actor?.dataset.pos;
    const rel = table.relations[i], clock = table.clocks[i], h = table.hand[i];
    if (action !== 'menu' && action !== 'tilt') setMenu(false);
    switch (action) {
      case 'menu':
        setMenu(menu.hidden);
        if (storageError) fail();
        break;
      case 'battle':
        change(() => { table.battle = !table.battle; },'','scene');
        focusBattle();
        break;
      case 'toggle-stats': toggleStats(); break;
      case 'tilt':
        tilt.toggle().then(enabled => { if (enabled) setMenu(false); });
        break;
      case 'actor': actorSheet(key,n); break;
      case 'select-player':
        table.selected = n;
        db?.save(table);
        drawScene();
        focusPlayer();
        break;
      case 'roster': roster(); break;
      case 'back': case 'forward':
        $('#scene').scrollBy({left:$('#scene').clientWidth * (action === 'back' ? -.7 : .7),behavior:'smooth'});
        break;
      case 'more': case 'less': {
        const value = actorAt(key,n).values[i];
        change(() => { value[0] = clamp(value[0] + (action === 'more' ? 1 : -1),0,value[1]); },'','scene');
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
        else change(() => { rel.value += action === 'rel-up' ? 1 : -1; },'','relations');
        break;
      case 'clock-add': editClock(); break;
      case 'clock-edit': editClock(i); break;
      case 'rewind': change(() => { clock.marks = Math.max(0,clock.marks-1); },'','clocks'); break;
      case 'advance':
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
      case 'view': {
        const slot = b.closest('.hand-slot');
        if (slot.classList.contains('pinned')) lower(slot);
        else { lift(slot); slot.classList.add('pinned'); slot.querySelector('[data-do="use"]').focus({preventScroll:true}); }
        break;
      }
      case 'grant': give(); break;
      case 'use':
        change(() => { if (--h.count === 0) table.hand.splice(i,1); },
          h.count > 1 ? '剩余 ' + (h.count-1) + ' 次恩惠' : '恩惠用尽 · 已归还','hand');
        break;
      case 'manage':
        sheet('调整恩惠',`<label>${esc(h.card.title)} · 剩余次数${numInput('count',h.count,1,Math.max(999,h.count),'剩余次数')}</label>`,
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
    if (!e.target.closest('.toolbar')) setMenu(false);
    if (!e.target.closest('.hand-slot.up')) lower($('.hand-slot.up'));
  });
  document.addEventListener('keydown',e => {
    if (!ready || desk.hidden || modal.open) return;
    if (e.key.toLowerCase() === 'h' && !e.repeat && !e.isComposing &&
        !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey &&
        !e.target.closest('input,textarea,select,[contenteditable]')) {
      e.preventDefault();
      toggleStats();
    }
    if (e.key === 'Escape') { setMenu(false); lower($('.hand-slot.up')); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });
  modal.addEventListener('click',e => { if (e.target === modal) modal.close(); });
  window.addEventListener('return-table',e => {
    editor.hidden = true;
    desk.hidden = false;
    tilt.sync();
    document.title = '异锁之心 · Deadlock Heart';
    if (e.detail) give(e.detail);
  });
  window.addEventListener('resize',() => {
    clearTimeout(previewId);
    previewId = setTimeout(() => {
      if (!ready) return;
      if (onStage() > 8) drawScene();
      drawHand();
      updateArrows();
    },100);
  });
  setup();
  window.addEventListener('library-ready',init,{once:true});
})();

function battleRuler({desk,scene,axis,label,select,move}) {
  const {fieldRadius,rangeBetween} = Campaign;
  const scale = document.createElement('div');
  scale.className = 'cell-strip';
  scale.hidden = true;
  const brackets = document.createElement('div');
  brackets.className = 'brackets';
  axis.append(brackets,scale);
  let actors = [], groups = [], enemyFocus, origin, room, picked, drag, dropped;
  const allowed = a => !room.guest || (a.player && room.canPlay() && a.person.seat === room.mine);
  const movable = a => allowed(a) && !Campaign.movementBlock(a.person);
  for (let x = -fieldRadius; x <= fieldRadius; x++) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell-target';
    cell.dataset.cell = x;
    cell.innerHTML = '<strong>' + label(x) + '</strong><i></i>';
    cell.onclick = () => place(x);
    cell.onkeydown = e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      (e.key === 'ArrowLeft' ? cell.previousElementSibling : cell.nextElementSibling)?.focus();
    };
    scale.append(cell);
  }

  function align() {
    if (axis.hidden) return;
    const scroll = scene.scrollLeft;
    for (const {members,bracket} of groups) {
      const first = members[0].node, last = members.at(-1).node;
      const left = Math.max(0,first.offsetLeft - scroll);
      const right = Math.min(scene.clientWidth,last.offsetLeft + last.offsetWidth - scroll);
      bracket.hidden = right-left < 26;
      bracket.style.left = left + 'px';
      bracket.style.width = Math.max(0,right-left) + 'px';
    }
  }
  scene.addEventListener('scroll',align,{passive:true});
  new ResizeObserver(align).observe(scene);

  function measure(actor) {
    origin = actor;
    for (const a of actors) {
      const chosen = a === origin;
      const distance = !origin || chosen ? '' : rangeBetween(origin.x,a.x);
      a.node.classList.toggle('chosen',chosen);
      a.node.dataset.distance = distance;
      a.hit.setAttribute('aria-pressed',String(chosen));
      a.flag.innerHTML = glyph(a.player ? 'star' : 'skull') +
        (distance ? '<b>' + distance.replace('范围','') + '</b>' : chosen && room.guest ? '<b>我</b>' : '');
      const blocked = Campaign.movementBlock(a.person);
      const title = [a.person.name,label(a.x),distance,blocked].filter(Boolean).join(' · ');
      a.hit.setAttribute('aria-label','选中' + title);
      a.flag.title = title + (a.mine ? (blocked ? '，无法移动' : ' · 点击移动') : '');
      a.flag.setAttribute('aria-label',a.flag.title);
    }
    for (const g of groups) {
      const active = g.x === origin?.x;
      g.bracket.classList.toggle('current-cell',active);
      g.bracket.title = label(g.x) + ' · ' + g.members.map(a=>a.person.name).join('、');
      g.bracket.setAttribute('aria-label',g.bracket.title);
    }
  }
  function clear() {
    drag?.ghost?.remove();
    drag = null;
    if (!picked) return;
    picked.node.classList.remove('moving');
    picked = null;
    scale.hidden = true;
    brackets.hidden = false;
    for (const a of actors) a.node.classList.remove('drop-here');
  }
  function choose(a,keyboard=false) {
    if (!movable(a)) return;
    picked = a;
    a.node.classList.add('moving');
    for (const cell of scale.children) {
      const x = +cell.dataset.cell;
      cell.classList.remove('drop-here');
      cell.classList.toggle('current-cell',a.x===x);
      const distance = rangeBetween(origin.x,x);
      cell.title = '移至 ' + label(x) + ' · ' + distance;
      cell.setAttribute('aria-label',cell.title);
      const others = actors.filter(b=>b!==a && b.x===x);
      cell.lastElementChild.innerHTML = others.slice(0,5).map(b=>b.player ? '<i></i>' : '<i class="foe"></i>').join('');
    }
    brackets.hidden = true;
    scale.hidden = false;
    if (keyboard) scale.children[a.x+fieldRadius].focus({preventScroll:true});
  }
  function place(x) {
    const a = picked;
    const keyboard = scale.querySelector(':focus-visible');
    clear();
    if (!a || !movable(a)) return;
    if (a.x !== x) move(a.person,x);
    if (keyboard) a.hit.focus({preventScroll:true});
  }

  function destination(e) {
    const el = document.elementFromPoint(e.clientX,e.clientY);
    const target = el?.closest('.cell-target,.actor');
    return target ? +target.dataset.cell : null;
  }
  function startDrag(e,a) {
    if (!e.isPrimary || e.button !== 0 || !movable(a)) return;
    clear();
    dropped = null;
    drag = {id:e.pointerId,a,x:e.clientX,y:e.clientY,handle:e.currentTarget};
    drag.handle.setPointerCapture(e.pointerId);
  }
  function dragMove(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const {a,x,y} = drag;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX-x,e.clientY-y)<6) return;
      choose(a);
      const ghost = drag.ghost = document.createElement('div');
      ghost.className = 'drag-card';
      ghost.dataset.side = a.player ? 0 : 1;
      ghost.style.color = getComputedStyle(a.node).getPropertyValue('--flag');
      ghost.append(a.node.querySelector('.paper').cloneNode(true),document.createElement('b'));
      ghost.lastChild.textContent = a.person.name;
      desk.append(ghost);
    }
    drag.ghost.style.translate = e.clientX + 'px ' + e.clientY + 'px';
    const cell = destination(e);
    if (cell === drag.over) return;
    drag.over = cell;
    for (const b of actors) b.node.classList.toggle('drop-here',b.x === cell && b !== a);
    for (const button of scale.children) button.classList.toggle('drop-here',+button.dataset.cell===cell);
  }
  function bind(handle,a,flag) {
    handle.onpointerdown = e => startDrag(e,a);
    handle.onpointermove = dragMove;
    handle.onpointercancel = clear;
    handle.onlostpointercapture = () => { if (drag?.handle === handle) clear(); };
    handle.onpointerup = e => {
      if (drag?.id !== e.pointerId) return;
      if (drag.ghost) dropped = handle;
      const x = dropped ? destination(e) : null;
      if (x !== null) place(x);
      else clear();
    };
    handle.onclick = e => {
      if (dropped === handle && e.detail) { dropped=null; return; }
      if (!allowed(a)) return;
      if (flag || room.guest) {
        const blocked = Campaign.movementBlock(a.person);
        if (blocked) return window.__DL__.toast(blocked+'，无法移动');
        choose(a,!e.detail);
      }
      else {
        clear();
        enemyFocus = a.player ? null : a.person;
        if (a.player) select(a.index);
        measure(a);
      }
    };
  }
  document.addEventListener('pointerdown',e => {
    if (picked && !scale.contains(e.target)) clear();
  },true);
  document.addEventListener('keydown',e => {
    if (picked && e.key === 'Escape') {
      const hit = picked.hit;
      clear();
      hit.focus({preventScroll:true});
    }
  });
  window.addEventListener('blur',clear);

  function draw(table,connection) {
    // 另一位玩家在拖动途中落子时，保留本地指针捕获和落点选择。
    const moving = picked?.node.isConnected && picked.node;
    const gesture = drag?.handle.isConnected && drag;
    if (gesture) drag = null;
    clear();
    room = connection;
    brackets.replaceChildren();
    groups = [];
    actors = [];
    axis.hidden = !table.battle;
    if (axis.hidden) { enemyFocus=origin=dropped=null; return; }
    for (const node of scene.children) {
      const player = node.dataset.actor === 'player', index = +node.dataset.pos;
      const person = player ? table.players[index] : table.enemies[index];
      const mine = !room.guest || (player && !!room.mine && person.seat === room.mine);
      const hit = node.querySelector('.portrait-hit');
      const flag = node.querySelector('.range-flag') || document.createElement(mine ? 'button' : 'span');
      flag.className = 'ribbon range-flag';
      if (!flag.parentNode) node.querySelector('.actor-name').before(flag);
      const a = {node,player,index,person,mine,hit,flag,x:person.battlePos,
        previous:node.dataset.cell === undefined ? null : node.offsetLeft};
      node.classList.toggle('restrained',Campaign.restrained(person));
      actors.push(a);
      if (mine) {
        flag.type = 'button';
        bind(hit,a,false);
        bind(flag,a,true);
      }
    }
    // 只重排画面。存档中的阵容顺序、编队下标和房间席位保持不变。
    actors.sort((a,b)=>a.x-b.x);
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const [j,a] of actors.entries()) {
      const {node,x} = a;
      node.dataset.cell = x;
      node.style.order = x;
      const offset = (2*j - actors.length + 1)/(actors.length-1);
      node.style.setProperty('--distance',Math.abs(offset));
      node.classList.toggle('out-left',offset < 0);
      node.classList.toggle('out-right',offset >= 0);
      let group = groups.at(-1);
      if (!group || group.x !== x) {
        group = {x,members:[],bracket:document.createElement('button')};
        groups.push(group);
      }
      group.members.push(a);
    }
    for (const {x,members,bracket} of groups) {
      bracket.type = 'button';
      bracket.className = 'range-bracket';
      bracket.dataset.cell = x;
      bracket.innerHTML = '<i></i><strong>' + label(x) + '</strong><i></i>';
      bracket.disabled = !members.some(a=>a.mine && !Campaign.movementBlock(a.person));
      bracket.onclick = e => {
        const a = members.find(a=>a === origin && movable(a)) || members.find(movable);
        if (a) choose(a,!e.detail);
      };
      brackets.append(bracket);
    }
    const focus = actors.find(a=>!room.guest && a.person === enemyFocus);
    if (!focus) enemyFocus = null;
    measure(room.guest ? actors.find(a=>a.mine) : focus || actors.find(a=>a.player && a.index === table.selected));
    align();
    if (moving) choose(actors.find(a=>a.node===moving));
    if (gesture) {
      gesture.a = actors.find(a=>a.node===gesture.a.node);
      gesture.over = null;
      drag = gesture;
    }
    if (animate) for (const a of actors) {
      if (a.previous === null) continue;
      const dx = a.previous - a.node.offsetLeft;
      if (dx) a.node.animate([{translate:dx+'px 0'},{translate:'0 0'}],{duration:280,easing:'cubic-bezier(.2,.75,.25,1)'});
    }
  }
  return {draw};
}

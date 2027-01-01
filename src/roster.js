/* 草稿独立于桌面。编队跟随成员，怪物预设只在捕获和载入时复制。 */
function openRoster({
  table, modal, sheet, change, focusBattle, characterButton, openStudio, links,
  canReadPlayer, readCurrentPlayer, resources, photoStyle, convert, btn, esc, numInput, check,
  start, saveCards
}) {
  const teams = structuredClone([table.players,table.enemies]);
  let draft = {
    teams, counts:[table.playerCount,table.battle ? table.enemyCount : 0],
    active:teams[0][table.selected], selecting:new Set(),
    squads:table.squads.map(s => ({name:s.name,members:s.members.map(i => teams[1][i])})),
    presets:table.encounters.slice(), presetsChanged:false, environments:table.environments.slice()
  };
  const past = [], future = [];
  let editing, busy = false;
  const labels = ['玩家','敌人'];
  const stats = [resources('player'),resources('enemy')];
  const minimum = side => side ? 0 : 1;
  const batch = [null,null];
  const sideOf = node => Number(node.closest('.squad').dataset.side);
  const onStage = side => draft.teams[side].slice(0,draft.counts[side]);

  function snapshot() {
    // 资源、位置独立回退。立绘、预设和车卡绑定信息在草稿内只替换，不就地改写。
    const copies = new Map();
    const teams = draft.teams.map(team => team.map(p => {
      const next = {...p,values:p.values.map(pair => pair.slice())};
      copies.set(p,next);
      return next;
    }));
    return {
      teams, counts:draft.counts.slice(), active:copies.get(draft.active),
      selecting:new Set([...draft.selecting].map(p => copies.get(p))),
      squads:draft.squads.map(s => ({name:s.name,members:s.members.map(p => copies.get(p))})),
      presets:draft.presets.slice(), presetsChanged:draft.presetsChanged, environments:draft.environments.slice()
    };
  }

  function teamPanel(side) {
    const name = labels[side];
    return `<section class="squad" data-side="${side}" aria-label="${name}阵容">
      <div class="team-head">
        <b>${glyph(side ? 'skull' : 'star')}${side ? '敌方小队' : '玩家小队'}</b>
        <span class="filigree"></span>
        ${btn('batch','批量调整'+name,glyph('list')+'批量','','aria-pressed="false"')}
        <div class="squad-size">
          ${btn('decrease','减少'+name,glyph('minus'))}
          ${numInput('size'+side,draft.counts[side],minimum(side),32,name+'人数')}
          ${btn('increase','增加'+name,glyph('plus'))}
        </div>
      </div>
      <div class="batch-bar" hidden>
        ${btn('all','全选或取消全选','全选')}<output></output>
        <select aria-label="批量调整的资源">${stats[side].map(([,label],i)=>`<option value="${i}">${label}</option>`).join('')}</select>
        ${numInput('delta'+side,1,1,999,'每人调整值')}
        ${btn('subtract','批量减少',glyph('minus')) + btn('add','批量增加',glyph('plus'))}
        ${btn('bench-many','选中成员离场','离场')}
      </div>
      <div class="team-scroll">
        <div class="squad-list"></div>
        ${side ? `<div class="standby">
          <b>暂无敌人出场</b>
          ${btn('open-enemies','从敌人卡库选取',glyph('cards')+'从敌人卡库选取','select-foe')}
        </div>` : ''}
        <div class="reserves"></div>
        <div class="no-result" hidden>没有匹配的${name}</div>
      </div>
      ${side ? `<div class="enemy-tools">
        <div class="library-nav">
          ${btn('groups','已存编队',glyph('people-fill')+'编队<strong></strong>','','aria-pressed="true"')}
          ${btn('presets','怪物预设',glyph('cards')+'怪物预设<strong></strong>','','aria-pressed="false"')}
          ${btn('recruit','新建敌人',glyph('plus')+'新建敌人','recruit')}
        </div>
        <div class="formations">
          <div class="stored">
            <select name="formation" aria-label="已存编队"></select>
            ${btn('deploy','部署选中编队，保留战损','部署') + btn('forget','删除编队，保留成员',glyph('close'))}
          </div>
          <div class="capture">
            <input type="text" maxlength="30" autocomplete="off" aria-label="编队名称" placeholder="编队名称 · 保留战损" name="group">
            ${btn('remember','记住出场顺序','保存编队')}
          </div>
        </div>
        <div class="encounters" hidden>
          <div class="encounter-list"></div>
          <div class="capture">
            <input name="encounter" maxlength="30" autocomplete="off" aria-label="怪物预设名称" type="text" placeholder="预设名称 · 固定数值">
            ${btn('capture','将当前敌方小队存为预设','存为预设')}
          </div>
        </div>
      </div>` : `<div class="player-tools">
        ${btn('recruit','新建玩家',glyph('plus')+'新建玩家','recruit')}
        ${btn('import-player','导入角色',glyph('up')+'导入角色')}
        <input type="file" accept=".json,application/json" hidden>
        ${btn('read-player','添加车卡器当前角色',glyph('plus')+'当前角色','',canReadPlayer ? '' : 'hidden')}
        ${btn('characters','车卡器',glyph('dossier')+'车卡器','',characterButton.hidden ? 'hidden' : '')}
      </div>`}
    </section>`;
  }
  const tabs = labels.map((label,i) => btn('side',label+'阵容',
    glyph(i ? 'skull' : 'star') + label + '<strong></strong>','',`data-tab="${i}"`)).join('');
  const form = sheet('主持人',`<div class="side-tabs">${tabs}</div>
    <div class="squads">${teamPanel(0)}${teamPanel(1)}</div>`,'应用更改',apply,null,'roster');
  form.noValidate = true;
  const find = selector => form.querySelector(selector);
  const button = action => find(`[data-do="${action}"]`);
  const panels = [...form.querySelectorAll('.squad')];
  const submit = find('[type=submit]');
  const notice = find('.message');
  const {formation,group,encounter} = form.elements;
  const title = find('#sheetTitle');
  find('.dialog-top').remove();
  form.insertAdjacentHTML('afterbegin',`<div class="lineup-nav">
    ${btn('open-enemies','前往敌人卡库',glyph('cards')+'敌人卡')}
    ${btn('open-environments','前往环境卡库',glyph('globe-americas-fill')+'环境卡')}
    <div class="member-search">
    ${glyph('search')}<input type="search" autocomplete="off" placeholder="搜索成员" aria-label="搜索场上和候补成员">
    ${btn('clear-search','清空搜索',glyph('close'),'','hidden')}</div></div>
    <div class="live-environments"></div>`);
  const search = find('[type=search]');
  find('.actions').insertAdjacentHTML('afterbegin',`<div class="draft-history">
    ${btn('draft-undo','撤销草稿更改',glyph('undo'))}
    ${btn('draft-redo','重做草稿更改',glyph('undo'))}
    <span role="status"></span></div>
    ${btn('save-only','仅保存预设，放弃其他草稿','仅保存预设','save-only','hidden')}`);
  submit.insertAdjacentHTML('afterbegin',glyph('checkmark'));
  function updateHistory() {
    submit.disabled = busy;
    button('save-only').disabled = busy;
    button('save-only').hidden = !draft.presetsChanged;
    button('draft-undo').disabled = busy || !past.length;
    button('draft-redo').disabled = busy || !future.length;
    find('.draft-history span').textContent = busy ? '读取中…' : past.length ? '草稿未应用' : '';
    find('.live-environments').innerHTML = draft.environments.map((c,i) =>
      `<div data-site="${i}">${btn('edit-site','编辑环境 · '+c.name,glyph('globe-americas-fill')+esc(c.name))}
      ${btn('remove-site','撤下环境 · '+c.name,glyph('close'))}</div>`).join('');
  }
  function record(field) {
    if (field && field === editing) return;
    editing = field;
    past.push(snapshot());
    if (past.length > 25) past.shift();
    future.length = 0;
    notice.textContent = '';
    updateHistory();
  }
  function restore(from,to) {
    if (busy || !from.length) return;
    editing = null;
    to.push(snapshot());
    draft = from.pop();
    batch.fill(null);
    notice.textContent = '';
    search.value = '';
    drawTeam(0);
    drawTeam(1);
    updateHistory();
  }
  function showSide(side) {
    form.dataset.viewSide = side;
    for (const tab of find('.side-tabs').children)
      tab.setAttribute('aria-pressed',+tab.dataset.tab === side);
  }
  function warn(message,field) {
    notice.textContent = message;
    if (field) {
      showSide(sideOf(field));
      if (field.closest('.member')?.hidden) clearSearch();
      field.scrollIntoView({block:'nearest'});
      field.focus({preventScroll:true});
    }
    return false;
  }
  function valid(side,includeSize = true) {
    const node = panels[side];
    const size = node.querySelector('.squad-size input');
    if (includeSize && !size.validity.valid) return warn('人数应为 '+minimum(side)+' 到 32 的整数',size);
    const field = node.querySelector('.member input:invalid');
    if (!field) return true;
    return warn(field.type === 'text' ? '请填写成员姓名' :
      field.getAttribute('aria-label')+'应为 '+field.min+' 到 '+field.max+' 的整数',field);
  }
  function apply() {
    if (busy || !valid(0) || !valid(1)) return false;
    const {teams,counts,squads,presets,active,selecting} = draft;
    if (selecting.size) return warn('请选择车卡存档，或取消勾选同步',find('.connect-row select'));
    if (!host.canLeave()) return false;
    if (!past.length) return;
    change(() => {
      for (const p of teams[1]) if (p.adversary) p.adversary = HostCards.fromActor(p);
      [table.players,table.enemies] = teams;
      table.environments = draft.environments;
      table.encounters = presets;
      table.squads = squads.map(s => ({name:s.name,members:s.members.map(p => teams[1].indexOf(p))}));
      table.playerCount = counts[0];
      table.battle = counts[1] > 0;
      if (table.battle) table.enemyCount = counts[1];
      const selected = teams[0].indexOf(active);
      table.selected = selected >= 0 && selected < counts[0] ? selected : 0;
    });
    focusBattle();
  }

  function member(side,person,i) {
    const id = (side ? 'e' : 'p') + i;
    const title = labels[side] + (i+1);
    const count = draft.counts[side];
    const selecting = draft.selecting.has(person);
    const remote = !side && table.room?.members.find(m=>m.seat===person.seat);
    const fields = stats[side].map(([icon,name,color],j) => {
      if (person.adversary && j !== 0 && j !== 2) return '';
      const [value,max] = person.values[j];
      return `<div class="quick-stat" data-stat="${j}" style="--stat:${color}">
        <div>${glyph(icon)}
          ${numInput(id+'v'+j,value,0,max,title+name)}
          <i>/</i>${numInput(id+'m'+j,max,Campaign.minLimit(side,j),Campaign.maxLimit(person,j),title+name+'上限')}
        </div>
        <div class="gauge"><span></span><input type="range" aria-label="调整${title}${name}" min="0" tabindex="-1"></div>
      </div>`;
    }).join('');
    return `<div class="member" data-place="${i}">
      <div class="position">
        <strong title="拖动调整站位" draggable="true">${String(i+1).padStart(2,'0')}</strong>
        <input type="checkbox" aria-label="选中${title}" ${batch[side]?.has(person) ? 'checked' : ''}>
      </div>
      <label class="headshot" title="上传立绘"><img alt="">
        <input type="file" accept="image/*" aria-label="${title}立绘">
      </label>
      <div class="identity">
        <input type="text" autocomplete="off" name="${id}name" value="${esc(person.name)}" aria-label="${title}姓名" maxlength="36" required pattern=".*\\S.*">
        ${side ? '' : remote ? `<div class="connect-row"><span>联机 · ${esc(remote.name)}</span></div>` : `<div class="connect-row" ${characterButton.hidden && !person.link ? 'hidden' : ''}>
          ${check(id+'link','同步',person.link || selecting)}
          ${person.link ? `<span title="${esc(person.link.name)}">${esc(person.link.name)}</span>` :
            selecting ? `<select aria-label="${title}车卡存档"><option value="">选择车卡存档…</option></select>` : ''}
        </div>`}
        <div class="row-tools">
          ${btn('earlier','上移',glyph('earlier'),'',!i ? 'disabled' : '')}
          ${btn('later','下移',glyph('later'),'',i+1 === count ? 'disabled' : '')}
          ${side ? btn('edit-foe','编辑敌人卡',glyph('dossier')+'卡面') + btn('copy','复制敌人',glyph('duplicate')+'复制','',count === 32 ? 'disabled' : '') : ''}
          ${btn('bench','暂时离场',glyph('exit')+'离场','',count === minimum(side) ? 'disabled' : '')}
        </div>
      </div>
      <div class="quick-stats">${fields}${person.adversary ?
        btn('edit-foe','查看敌人卡','难度 '+esc(person.adversary.difficulty)+'　阈值 '+esc(person.adversary.threshold || '—'),'foe-stats') : ''}</div>
    </div>`;
  }

  function gauge(field) {
    const [value,max] = field.querySelectorAll('input');
    const n = +max.value;
    const bar = field.querySelector('.gauge');
    const range = bar.querySelector('input');
    range.disabled = !max.validity.valid || n <= 0;
    range.max = n;
    range.value = value.value;
    field.classList.toggle('three-digits',n >= 100 || +value.value >= 100);
    bar.style.setProperty('--fill',(n ? Campaign.clamp(+value.value/n,0,1)*100 : 0)+'%');
    bar.style.setProperty('--unit',100/(n > 0 && n <= 18 ? n : 1)+'%');
    field.title = value.getAttribute('aria-label')+' '+value.value+' / '+max.value;
  }
  function filter() {
    const q = search.value.trim().toLowerCase();
    button('clear-search').hidden = !search.value;
    panels.forEach((panel,side) => {
      let matches = 0;
      const match = (node,i) => {
        node.hidden = !draft.teams[side][i]?.name.toLowerCase().includes(q);
        if (!node.hidden) matches++;
      };
      panel.querySelectorAll('.member').forEach((row,i)=>match(row,i));
      panel.querySelectorAll('[data-do=recall]').forEach(b=>match(b,+b.dataset.index));
      panel.querySelector('.reserves').hidden = !panel.querySelector('[data-do=recall]:not([hidden])');
      panel.querySelector('.no-result').hidden = !q || matches > 0;
      if (side) panel.querySelector('.standby').hidden = !!draft.counts[1] || !!q;
    });
  }
  function clearSearch() {
    search.value = '';
    filter();
  }
  function drawTeam(side,target) {
    const node = panels[side];
    const list = node.querySelector('.squad-list');
    const act = key => node.querySelector(`[data-do="${key}"]`);
    const count = draft.counts[side];
    const team = draft.teams[side];
    const size = node.querySelector('.squad-size input');
    if (+size.value !== count || !size.validity.valid) size.value = count;
    find(`.side-tabs [data-tab="${side}"] strong`).textContent = count;
    act('decrease').disabled = count === minimum(side);
    act('increase').disabled = count === 32;
    act('batch').disabled = !count;
    node.querySelectorAll('.recruit,[data-do=import-player],[data-do=read-player]').forEach(b=>b.disabled = count === 32);
    if (side) drawLibrary();
    list.innerHTML = onStage(side).map((person,i)=>member(side,person,i)).join('');
    for (const [i,row] of [...list.children].entries()) {
      const person = team[i];
      photoStyle(row.querySelector('img'),person);
      row.querySelectorAll('.quick-stat').forEach(gauge);
      const select = row.querySelector('.connect-row select');
      if (select) chooseSave(select);
    }
    const bench = team.slice(count).map((p,i) =>
      btn('recall','出场 · '+p.name,glyph('plus')+'<span>'+esc(p.name)+'</span>','',
        `data-index="${i+count}" ${count === 32 ? 'disabled' : ''}`)).join('');
    node.querySelector('.reserves').innerHTML = bench ? '<b>候补</b>'+bench : '';
    updateBatch(side);
    filter();
    if (target !== undefined) {
      const row = list.children[target];
      if (row?.hidden) clearSearch();
      row?.scrollIntoView({block:'nearest'});
      if (row && !matchMedia('(prefers-reduced-motion:reduce)').matches)
        row.animate([{backgroundColor:'var(--flash)'},{backgroundColor:'transparent'}],{duration:420});
    }
  }
  function libraryTab(presets) {
    find('.encounters').hidden = !presets;
    find('.formations').hidden = presets;
    button('groups').setAttribute('aria-pressed',!presets);
    button('presets').setAttribute('aria-pressed',presets);
  }
  function drawLibrary(index = formation.selectedIndex) {
    const {squads,presets,counts} = draft;
    find('.enemy-tools').hidden = !counts[1] && !squads.length && !presets.length;
    find(counts[1] ? '.library-nav' : '.standby').append(find('.squad[data-side="1"] .recruit'));
    button('groups').querySelector('strong').textContent = squads.length;
    button('presets').querySelector('strong').textContent = presets.length;
    formation.innerHTML = squads.map(({name,members},i) =>
      `<option value="${i}">${esc(name)} · ${members.length} 人</option>`).join('');
    formation.parentElement.hidden = !squads.length;
    formation.selectedIndex = Campaign.clamp(index,0,squads.length-1);
    find('.encounter-list').innerHTML = presets.map((item,i) => {
      const names = esc(item.members.map(p=>p.name).join('、'));
      return `<div class="encounter" data-preset="${i}">
        <div title="${names}"><b>${esc(item.name)} · ${item.members.length} 人</b><span>${names}</span></div>
        ${btn('stage','载入到草稿 · '+item.name,'载入')}
        ${btn('summon','应用更改并投放 · '+item.name,'投放','summon')}
        ${btn('drop-encounter','移除预设 · '+item.name,glyph('close'))}</div>`;
    }).join('');
    button('remember').disabled = button('capture').disabled = !counts[1];
    if (!counts[1] && !squads.length && presets.length) libraryTab(true);
  }
  function saveLineup(preset) {
    const input = preset ? encounter : group;
    const name = input.value.trim();
    const list = preset ? draft.presets : draft.squads;
    const type = preset ? '预设' : '编队';
    if (!name) return warn('请填写'+type+'名称',input);
    if (list.some(s => s.name === name)) return warn(type+'名称已存在，请换个名称',input);
    record();
    let members = onStage(1);
    if (preset) {
      members = structuredClone(members);
      members.forEach(p=>delete p.summoned);
      draft.presetsChanged = true;
    }
    list.push({name,members});
    input.value = '';
    drawLibrary(preset ? formation.selectedIndex : list.length-1);
    updateHistory();
    if (preset) find('.encounter-list').lastElementChild.scrollIntoView({block:'nearest'});
  }
  function deploy(preset) {
    record();
    const {teams,squads,presets} = draft;
    let members, bench;
    if (preset === undefined) {
      members = squads[formation.selectedIndex].members;
      bench = teams[1].filter(p=>!members.includes(p));
    } else {
      members = structuredClone(presets[preset].members);
      members.forEach(p=>p.summoned = true);
      bench = teams[1].filter(p=>!p.summoned || squads.some(s=>s.members.includes(p)));
    }
    teams[1] = [...members,...bench];
    setCount(1,members.length,0);
  }

  function setCount(side,count,target) {
    const team = draft.teams[side];
    while (team.length < count) team.push(Campaign.actor(!!side,team.length,table.demo));
    draft.counts[side] = count;
    if (!side) team.slice(count).forEach(p=>draft.selecting.delete(p));
    batch[side] = null;
    search.value = '';
    drawTeam(side,target);
  }
  function append(side,person) {
    const count = draft.counts[side];
    draft.teams[side].splice(count,0,person);
    setCount(side,count+1,count);
    const name = panels[side].querySelector(`[data-place="${count}"] [type=text]`);
    name.focus({preventScroll:true});
    name.select();
  }
  function bench(side,selected) {
    const stage = onStage(side);
    const keep = stage.filter(p=>!selected.has(p));
    record();
    draft.teams[side].splice(0,stage.length,...keep,...stage.filter(p=>selected.has(p)));
    setCount(side,keep.length);
  }
  function move(side,from,to) {
    if (from === to || to < 0 || to >= draft.counts[side]) return;
    record();
    const team = draft.teams[side];
    team.splice(to,0,...team.splice(from,1));
    drawTeam(side,to);
  }
  function updateBatch(side) {
    const node = panels[side];
    const chosen = batch[side];
    const bar = node.querySelector('.batch-bar');
    node.querySelector('[data-do=batch]').setAttribute('aria-pressed',!!chosen);
    node.classList.toggle('batching',!!chosen);
    bar.hidden = !chosen;
    bar.querySelector('input').disabled = !chosen;
    if (!chosen) return;
    const count = chosen.size;
    const total = draft.counts[side];
    if (side) {
      const select = bar.querySelector('select');
      const restricted = [...chosen].some(p=>p.adversary);
      select.options[1].disabled = select.options[3].disabled = restricted;
      if (select.selectedOptions[0].disabled) select.value = '0';
    }
    bar.querySelector('output').textContent = count+'/'+total;
    bar.querySelector('[data-do=all]').textContent = count === total ? '全不选' : '全选';
    bar.querySelector('[data-do=bench-many]').disabled = !count || total-count < minimum(side);
    bar.querySelectorAll('[data-do=add],[data-do=subtract]').forEach(b=>b.disabled = !count);
    node.querySelectorAll('.member').forEach((row,i)=>{
      const marked = chosen.has(draft.teams[side][i]);
      row.querySelector('.position input').checked = marked;
      row.classList.toggle('marked',marked);
    });
  }
  function adjust(side,sign) {
    const bar = panels[side].querySelector('.batch-bar');
    const delta = bar.querySelector('input');
    if (!delta.reportValidity()) return;
    const stat = +bar.querySelector('select').value;
    const rows = [...batch[side]].map(p=>p.values[stat]);
    if (!rows.some(([v,max])=>sign > 0 ? v < max : v > 0)) return;
    record();
    for (const row of rows) row[0] = Campaign.clamp(row[0]+sign*Number(delta.value),0,row[1]);
    drawTeam(side);
  }

  async function read(work) {
    if (busy) return;
    busy = true;
    notice.textContent = '';
    updateHistory();
    find('.squads').inert = true;
    try {
      await work();
    } catch (e) {
      notice.textContent = e instanceof SyntaxError ? '请选择车卡器导出的角色 JSON' : e.message;
    } finally {
      busy = false;
      find('.squads').inert = false;
      updateHistory();
    }
  }
  const current = () => modal.open && form.isConnected;
  async function chooseSave(select) {
    try {
      const {saves,activeId} = await links.request('list');
      if (!select.isConnected || !current()) return;
      for (const {id,name,saveName} of saves) {
        const option = new Option((id === activeId ? '当前 · ' : '') + (name || '未命名') + ' · ' + saveName,id);
        option.disabled = draft.teams[0].some(p=>p.link?.id === id);
        select.add(option);
      }
      if (!saves.length) throw Error('请先在车卡器保存一个角色');
    } catch (e) { if (select.isConnected) notice.textContent = e.message; }
  }
  function addCharacter(file) {
    read(async () => {
      const data = file ? JSON.parse(await file.text()) : await readCurrentPlayer();
      if (file && !Array.isArray(data?.cards)) throw Error('请选择车卡器导出的角色 JSON');
      const player = Campaign.sheetPlayer(data);
      if (!current() || !valid(0)) return;
      if (draft.counts[0] >= 32) throw Error('玩家已满，请先让一位玩家离场');
      record();
      append(0,player);
    });
  }

  const picker = find('.player-tools input');
  picker.onchange = () => {
    const file = picker.files[0];
    picker.value = '';
    if (file) addCharacter(file);
  };
  search.oninput = () => {
    for (const side of [0,1]) {
      batch[side] = null;
      updateBatch(side);
    }
    filter();
  };
  form.addEventListener('focusout',e => {
    if (e.target === editing) editing = null;
  });
  form.oninput = ({target:field}) => {
    const panel = field.closest('.squad');
    if (!panel) return;
    const side = sideOf(panel);
    if (field.closest('.squad-size')) {
      if (!field.validity.valid) return;
      if (!valid(side,false)) { field.value = draft.counts[side]; return; }
      if (+field.value === draft.counts[side]) return;
      record(field);
      setCount(side,+field.value,+field.value-1);
      return;
    }
    const row = field.closest('.member');
    if (!row || !['number','text','range'].includes(field.type)) return;
    const person = draft.teams[side][+row.dataset.place];
    record(field);
    if (field.type === 'text') {
      person.name = field.value.trim();
    } else {
      const stat = field.closest('.quick-stat');
      const [value,max] = stat.querySelectorAll('input');
      if (field.type === 'range') value.value = field.value;
      value.max = max.value;
      person.values[+stat.dataset.stat] = [value.valueAsNumber,max.valueAsNumber];
      gauge(stat);
    }
  };
  form.onchange = ({target:field}) => {
    const row = field.closest('.member');
    if (!row) return;
    const side = sideOf(row);
    const i = +row.dataset.place;
    const person = draft.teams[side][i];
    if (field.type === 'range') {
      editing = null;
    } else if (field.closest('.position')) {
      if (field.checked) batch[side].add(person);
      else batch[side].delete(person);
      updateBatch(side);
    } else if (field.type === 'file') {
      const file = field.files[0];
      field.value = '';
      if (!file) return;
      read(async () => {
        let art;
        try { art = await convert(file); }
        catch { throw Error('无法读取立绘，请换一张图片'); }
        if (!current()) return;
        record();
        Object.assign(person,{art,x:50,y:50,zoom:100,fit:false});
        photoStyle(row.querySelector('img'),person);
      });
    } else if (field.matches('.connect-row input')) {
      if (!valid(side)) { field.checked = !field.checked; return; }
      record();
      if (field.checked) draft.selecting.add(person);
      else { draft.selecting.delete(person); delete person.link; }
      drawTeam(side,i);
    } else if (field.matches('.connect-row select') && field.value) {
      if (!valid(side)) { field.value = ''; return; }
      read(async () => {
        const id = field.value;
        field.value = '';
        const info = await links.read(id);
        if (!current()) return;
        if (draft.teams[0].some(p=>p.link?.id === info.link.id)) throw Error('此存档已关联另一位玩家');
        record();
        links.bind(person,info);
        draft.selecting.delete(person);
        drawTeam(side,i);
      });
    }
  };

  form.onclick = event => {
    const b = event.target.closest('button[data-do]');
    if (!b || b.disabled || busy) return;
    const action = b.dataset.do;
    switch (action) {
      case 'side': return showSide(+b.dataset.tab);
      case 'clear-search': clearSearch(); search.focus(); return;
      case 'draft-undo': return restore(past,future);
      case 'draft-redo': return restore(future,past);
      case 'open-enemies': return host.open('enemy');
      case 'open-environments': return host.open('environment');
      case 'edit-site': {
        const index = +b.closest('[data-site]').dataset.site;
        return host.edit(draft.environments[index],index);
      }
      case 'remove-site':
        record();
        draft.environments.splice(+b.closest('[data-site]').dataset.site,1);
        return updateHistory();
      case 'save-only':
        if (!host.canLeave()) return;
        change(() => { table.encounters = draft.presets; },'已保存预设，桌面阵容未变');
        modal.close();
        return;
      case 'groups': case 'presets': return libraryTab(action === 'presets');
      case 'close': return;
    }
    const side = sideOf(b);
    if (!valid(side)) return;
    notice.textContent = '';
    const count = draft.counts[side];
    const team = draft.teams[side];
    const i = +b.closest('.member')?.dataset.place;
    const preset = +b.closest('[data-preset]')?.dataset.preset;
    switch (action) {
      case 'characters': return openStudio();
      case 'edit-foe': return host.edit(HostCards.fromActor(team[i]),i);
      case 'import-player': return picker.click();
      case 'read-player': return addCharacter();
      case 'increase': case 'decrease': {
        record();
        const n = count + (action === 'increase' ? 1 : -1);
        return setCount(side,n,n-1);
      }
      case 'earlier': case 'later': return move(side,i,i+(action === 'earlier' ? -1 : 1));
      case 'bench': return bench(side,new Set([team[i]]));
      case 'recall': case 'recruit': case 'copy': {
        record();
        let person;
        if (action === 'copy') {
          person = structuredClone(team[i]);
          delete person.seat;
          delete person.summoned;
          person.name = person.name.slice(0,31)+' '+(team.length+1);
        } else if (action === 'recall') person = team.splice(+b.dataset.index,1)[0];
        else person = Campaign.actor(!!side,team.length,table.demo);
        return append(side,person);
      }
      case 'batch': {
        const visible = onStage(side).filter((_,i)=>!panels[side].querySelector(`[data-place="${i}"]`).hidden);
        clearSearch();
        batch[side] = batch[side] ? null : new Set(visible);
        return updateBatch(side);
      }
      case 'all':
        batch[side] = new Set(batch[side].size === count ? [] : onStage(side));
        return updateBatch(side);
      case 'bench-many': return bench(side,batch[side]);
      case 'add': case 'subtract': return adjust(side,action === 'add' ? 1 : -1);
      case 'remember': case 'capture': return saveLineup(action === 'capture');
      case 'stage': case 'summon':
        if (action === 'summon' && (!valid(0) || draft.selecting.size)) {
          if (draft.selecting.size) warn('请先选择车卡存档',find('.connect-row select'));
          return;
        }
        deploy(preset);
        if (action === 'summon') form.requestSubmit();
        return;
      case 'deploy': return deploy();
      case 'drop-encounter':
        record();
        draft.presets.splice(preset,1);
        draft.presetsChanged = true;
        updateHistory();
        return drawLibrary();
      case 'forget':
        record();
        draft.squads.splice(formation.selectedIndex,1);
        return drawLibrary();
    }
  };
  form.onkeydown = event => {
    if (event.isComposing || busy) return;
    const mod = event.ctrlKey || event.metaKey;
    const typing = event.target.matches('input,select');
    if (event.key === 'Enter' && (event.target.matches('input:not([type=file])') || mod)) {
      event.preventDefault();
      if (mod) form.requestSubmit();
      else if (event.target === group) button('remember').click();
      else if (event.target === encounter) button('capture').click();
      else event.target.blur();
    } else if (!typing && mod && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      button(event.shiftKey ? 'draft-redo' : 'draft-undo').click();
    } else if (!typing && !mod && event.key === '/') {
      event.preventDefault();
      search.focus();
    }
  };

  let dragging;
  function clearDrop() {
    find('.drop-target')?.classList.remove('drop-target');
  }
  form.ondragstart = e => {
    if (!e.target.matches('.position strong')) return;
    const side = sideOf(e.target);
    if (!valid(side)) { e.preventDefault(); return; }
    dragging = e.target.closest('.member');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setDragImage(dragging,20,28);
  };
  form.ondragover = e => {
    if (!dragging) return;
    const row = e.target.closest('.member');
    clearDrop();
    if (!row || sideOf(row) !== sideOf(dragging) || row === dragging) return;
    e.preventDefault();
    row.classList.add('drop-target');
    row.classList.toggle('drop-after',+row.dataset.place > +dragging.dataset.place);
  };
  form.ondrop = e => {
    const row = e.target.closest('.drop-target');
    if (!dragging || !row) return;
    e.preventDefault();
    move(sideOf(row),+dragging.dataset.place,+row.dataset.place);
    dragging = null;
  };
  form.ondragend = () => { clearDrop(); dragging = null; };
  showSide(0);
  drawTeam(0);
  drawTeam(1);
  updateHistory();
  const host = openHostPage({
    modal, form, title, table, saveCards, esc, convert, start,
    hasDraft:()=>past.length>0, isBusy:()=>busy,
    firstEnvironment:()=>draft.environments[0],
    showTeam:()=>showSide(1),
    stage(card,count,index) {
      const enemy = HostCards.kind(card) === 'enemy';
      if (enemy && !valid(1)) throw Error('请先在出场阵容中修正敌人数值');
      if (enemy && index == null && draft.counts[1]+count>32) throw Error('敌方最多同时出场 32 人');
      record();
      if (enemy) {
        if (index != null) HostCards.assign(draft.teams[1][index],card,false);
        else {
          const incoming = Array.from({length:count},(_,i)=>HostCards.assign(Campaign.actor(true,i),card,true));
          draft.teams[1].splice(draft.counts[1],0,...incoming);
          draft.counts[1] += count;
        }
      } else if (index == null) draft.environments.push(structuredClone(card));
      else draft.environments[index] = structuredClone(card);
      showSide(1);
      setCount(1,draft.counts[1],enemy ? index ?? draft.counts[1]-1 : undefined);
      updateHistory();
      return enemy ? panels[1].querySelectorAll('.member')[index ?? draft.counts[1]-1] :
        find('.live-environments').children[index ?? draft.environments.length-1];
    }
  });
}

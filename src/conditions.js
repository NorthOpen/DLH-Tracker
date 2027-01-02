function actorConditions({sheet,modal,btn,esc,change}) {
  const rules = {...Campaign.combatStates,...Campaign.conditions};
  const names = Object.keys(Campaign.conditions);
  const states = ['正常',...Object.keys(Campaign.combatStates)];
  const symbols = {隐藏:'concealed',束缚:'chains',脆弱:'fragile',正常:'pulse',昏迷:'slumber',死亡:'mortality'};
  function icon(name) {
    const stamp = window.__DL__.effectIcons[name];
    return stamp ? `<i class="stamp ${stamp}" aria-hidden="true"></i>` : glyph(symbols[name]);
  }
  function seal(state) {
    return `<span class="combat-symbol">${icon(state)}</span><b>${state}</b>`;
  }
  function badge(person,guest) {
    const state = person.combatState;
    if (!state) return '';
    const label = [guest ? '查看状态' : '标记状态',person.name,state].join(' · ');
    return btn('conditions',label,seal(state),'combat-seal',`aria-haspopup="dialog" data-mark="${state}"`);
  }
  function shield(name,option=false) {
    const attr = option ? '' : ` data-mark="${name}" title="${name}"`;
    return `<span class="effect-shield"${attr}>${icon(name)}<b>${name}</b>${option ? glyph('checkmark') : ''}</span>`;
  }
  function marksHTML(person) {
    const marks = person.conditions;
    const ordered = Campaign.restrained(person) ? ['束缚',...marks.filter(name=>name!=='束缚')] : marks;
    const more = [1,2,3,4,5].filter(n=>marks.length>n+1).map(n=>
      `<strong class="effect-shield" data-limit="${n}" title="${ordered.slice(n).join('、')}">+${marks.length-n}</strong>`).join('');
    return ordered.map(name=>shield(name)).join('')+more;
  }
  function bar(person,guest) {
    const marks = person.conditions || [];
    if (!marks.length && (guest || person.combatState)) return '';
    const label = [guest ? '查看状态' : '标记状态',person.name,marks.join('、')].filter(Boolean).join(' · ');
    return btn('conditions',label,marks.length ? marksHTML(person) : glyph('plus')+'状态','condition-bar',
      `aria-haspopup="dialog" data-count="${marks.length}"`);
  }
  function rule(name) {
    const text = esc(rules[name]).replace(/优势|劣势|无法移动或行动|无法移动|不会成为攻击目标|1 点或更多生命|长休/g,'<em>$&</em>');
    return `<section class="condition-rule" data-mark="${name}">
      <h3>${icon(name)}${name}</h3><p id="rule-${name}">${text}</p></section>`;
  }
  const title = person => '角色状态<span>' + esc(person.name) + '</span>';
  function view(person,key,index) {
    const entries = [person.combatState,...(person.conditions || [])].filter(Boolean);
    if (!entries.length) return;
    const form = sheet(title(person),entries.map(rule).join(''),'完成',()=>{},null,'conditions');
    form.querySelector('.cancel').hidden = true;
    form.dataset.team = key;
    form.dataset.index = index;
  }
  function refresh(next,prev) {
    if (!modal.open || modal.dataset.kind!=='conditions') return;
    const {team,index} = modal.querySelector('form').dataset;
    const old = prev[team][index], person = next[team][index];
    if (!person || (!person.conditions?.length && !person.combatState) || person.name!==old.name || person.seat!==old.seat) modal.close();
    else if (old.combatState!==person.combatState || !RoomState.equal(old.conditions,person.conditions)) view(person,team,index);
  }
  function edit(person,focus,actor,team) {
    const current = person.conditions || [];
    let state = person.combatState, recovery;
    const sleeping = team.filter(p=>p.combatState==='昏迷');
    const status = states.map(name=>`<button type="button" data-state="${name}" data-mark="${name}" ${name==='正常'?'':'aria-describedby="rule-'+name+'"'}>
      ${icon(name)}<b>${name}</b></button>`).join('');
    const options = names.map(name=>`<button type="button" data-mark="${name}" aria-pressed="${current.includes(name)}" aria-describedby="rule-${name}">
      ${shield(name,true)}</button>`).join('');
    const wake = state==='昏迷' ? `<div class="recovery">
      <button type="button" data-wake="heal">${glyph('heart')}盟友治疗 +1</button>
      <button type="button" data-wake="rest" title="${esc(sleeping.map(p=>p.name).join('、'))}">${glyph('moon')}长休唤醒 ${sleeping.length} 人</button>
      </div>` : '';
    const form = sheet(title(person),`<div class="condition-layout">
      <div class="state-preview" data-side="${actor.dataset.actor==='enemy'?1:0}" aria-hidden="true"><div class="preview-seal"></div><div class="condition-bar"></div></div>
      <div class="state-control"><h3>战斗状态</h3>
        <div class="combat-options" role="group" aria-label="战斗状态">${status}</div>${wake}</div>
      <div class="mark-control"><h3>持续效应</h3>
        <div class="condition-options" role="group" aria-label="持续效应">${options}
          <button type="button" class="clear-marks">${glyph('erase')}清除效应</button>
        </div></div></div>
      <div class="condition-preview">${Object.keys(rules).map(rule).join('')}</div>`,'应用',()=>{
        const next = selected();
        if (!recovery && state===person.combatState && next.length===current.length && next.every(name=>current.includes(name))) return;
        if (recovery==='heal' && full()) throw Error('生命已满，请确认恢复方式');
        change(()=>{
          person.conditions = next;
          if (state) person.combatState = state;
          else delete person.combatState;
          if (recovery==='heal') person.values[0][0]++;
          if (recovery==='rest') for (const ally of sleeping) delete ally.combatState;
        },'','scene');
      },null,'conditions');
    const portrait = form.querySelector('.state-preview');
    portrait.prepend(actor.querySelector('.paper').cloneNode(true));
    const stamps = portrait.querySelector('.condition-bar');
    const modes = [...form.querySelectorAll('[data-state]')];
    const choices = [...form.querySelectorAll('.condition-options [data-mark]')];
    const heal = form.querySelector('[data-wake=heal]');
    const full = ()=>person.values[0][0]>=person.values[0][1];
    const selected = ()=>choices.filter(b=>b.ariaPressed==='true').map(b=>b.dataset.mark);
    const clear = form.querySelector('.clear-marks');
    function preview(name) {
      for (const el of form.querySelectorAll('.condition-rule')) el.classList.toggle('reading',name===el.dataset.mark);
    }
    function update() {
      const marks = selected();
      clear.disabled = stamps.hidden = !marks.length;
      stamps.dataset.count = marks.length;
      stamps.innerHTML = marksHTML({conditions:marks});
      if (state) portrait.dataset.combat = state;
      else delete portrait.dataset.combat;
      portrait.querySelector('.preview-seal').innerHTML = state ? seal(state) : '';
      for (const b of modes) b.ariaPressed = String(b.dataset.state===(state || '正常'));
      for (const b of form.querySelectorAll('[data-wake]')) b.ariaPressed = String(b.dataset.wake===recovery);
      if (heal) heal.disabled = full();
      form.querySelector('.primary').textContent = recovery==='rest' ? '确认长休' : recovery==='heal' ? '确认治疗' : '应用';
    }
    for (const button of modes) {
      const name = button.dataset.state;
      if (name!=='正常') button.onpointerenter = button.onfocus = ()=>preview(name);
      button.onclick = ()=>{
        recovery = null;
        state = name==='正常' ? undefined : name;
        preview(state || selected()[0]);
        update();
      };
    }
    for (const button of form.querySelectorAll('[data-wake]')) {
      button.onclick = ()=>{
        recovery = recovery===button.dataset.wake ? null : button.dataset.wake;
        state = recovery ? undefined : '昏迷';
        preview('昏迷');
        update();
      };
    }
    for (const button of choices) {
      const read = () => preview(button.dataset.mark);
      button.onpointerenter = button.onfocus = read;
      button.onclick = ()=>{
        button.ariaPressed = String(button.ariaPressed!=='true');
        read();
        update();
      };
    }
    clear.onclick = ()=>{
      for (const button of choices) button.ariaPressed = 'false';
      preview(state);
      update();
    };
    preview(focus || state || current[0]);
    update();
  }
  return {bar,badge,view,edit,refresh};
}

function deskDice({desk,room,links,change,table,esc,btn,toast,tilt}) {
  const dialog=document.querySelector('#diceDialog');
  const dock=desk.querySelector('#diceDock'), track=desk.querySelector('#fearTrack');
  const launch=desk.querySelector('#rollDice'), toggle=desk.querySelector('[data-do=toggle-dice]');
  const $=selector=>dialog.querySelector(selector);
  const signed=n=>n>0?'+'+n:String(n);
  const {titles,settlement}=RollRules;
  const key='dlht.roll.'+location.pathname+(room.guest?location.hash:'');
  const options=(entries,choice)=>entries.map(([v,title])=>`<option value="${v}" ${v===choice?'selected':''}>${esc(title)}</option>`).join('');
  const heading=(name,cls)=>`<div class="dice-heading ${cls}">${name}</div>`;
  const counter=(name,text,value=0)=>`<div class="roll-counter"><label for="roll-${name}">${text}</label>
    <div>${btn('decrease','减少'+text,glyph('minus'))}
    <input id="roll-${name}" name="${name}" type="number" min="-999" max="999" value="${value}" required>
    ${btn('increase','增加'+text,glyph('plus'))}</div></div>`;
  const check=(name,text,value,extra='',icon='')=>`<label class="dice-choice">
    <input type="checkbox" name="${name}" value="${value}">${icon?glyph(icon):''}
    <i>${glyph('checkmark')}</i><span>${esc(text)}</span><strong>${extra}</strong></label>`;
  const rule=`<span class="filigree"></span>`;
  launch.innerHTML=glyph('polyhedron')+'<b>掷骰</b>';
  const gems=Array.from({length:12},(_,i)=>room.guest?'<i></i>':
    btn('fear-set','恐惧 '+(i+1),'', '',`data-value="${i+1}"`)).join('');
  track.innerHTML=`<div class="fear-head">${rule}${glyph('dread')}<b>恐惧</b><strong></strong>${rule}</div>
    ${room.guest?'':btn('fear-down','减少恐惧',glyph('minus'))}
    <div class="fear-gems" aria-label="恐惧点" role="group">${gems}</div>
    ${room.guest?'':btn('fear-up','增加恐惧',glyph('plus'))}`;
  let draft, busy=false, restore=true, error='', timer;
  const player=()=>room.guest?room.own():table().players.slice(0,table().playerCount)[draft.index];
  const link=p=>room.guest?room.bound():p?.link;
  function problem() {
    if (!table().diceEnabled) return '本战役已关闭掷骰';
    if (room.guest && !room.canPlay()) return '未连接到当前座位';
    if (draft.gm) return '';
    const p=player();
    if (!p || p.name!==draft.name || p.seat!==draft.seat || link(p)?.id!==draft.linkId) return '角色或车卡关联已更改';
    if (room.guest && draft.previous!==room.lastRoll) return '此座位已有其他掷骰结果';
    if (p.combatState) return p.name+'处于'+p.combatState+'状态';
    if ((draft.roll?.cost ?? cost())>p.values[3][0]) return '希望不足';
    return '';
  }
  function remember() {
    try {
      if (draft?.roll) sessionStorage.setItem(key,JSON.stringify(draft));
      else sessionStorage.removeItem(key);
    } catch { /* 临时存储不可用时仍保留当前弹窗。 */ }
  }
  function close() {
    clearTimeout(timer);
    busy=false;
    draft=null;
    remember();
    dialog.close();
    dialog.replaceChildren();
    tilt.sync();
  }
  dialog.oncancel=e=>{
    e.preventDefault();
    if (!draft?.roll) close();
  };
  dialog.onclick=e=>{
    if (e.target===dialog && !draft?.roll) return close();
    const b=e.target.closest('button');
    if (!b || busy) return;
    const action=b.dataset.do;
    if (action==='close' && !draft.roll) close();
    if (action==='decrease' || action==='increase') {
      const input=b.parentElement.querySelector('input');
      if (action==='increase') input.stepUp(); else input.stepDown();
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    if (action==='effect') addEffect();
    if (action==='remove') {
      b.closest('.roll-effect').remove();
      updateSetup();
    }
    if (action==='force') {
      draft.roll.force=b.dataset.force;
      updateResult();
    }
    if (action==='reroll') rollAgain(b.dataset.mode);
    if (action==='pick-roll') {
      const values=draft.rolls[Number(b.dataset.pick)];
      RollRules.setDice(draft.roll,values);
      updateResult();
      drawStill();
    }
    if (action==='swap') {
      draft.roll.faces.reverse();
      updateResult();
      drawStill();
    }
    if (action==='confirm') confirmResult();
  };
  function refresh() {
    const t=table();
    if (!t) return;
    toggle.setAttribute('aria-checked',t.diceEnabled);
    dock.hidden=!t.diceEnabled || room.guest && !room.mine;
    if (!dock.hidden) {
      track.querySelector('strong').textContent=t.fear;
      const meter=track.querySelector('.fear-gems');
      meter.setAttribute('aria-label','恐惧 '+t.fear+'/12');
      [...meter.children].forEach((gem,i)=>{
        gem.classList.toggle('lit',i<t.fear);
        if (!room.guest) gem.setAttribute('aria-pressed',i<t.fear);
      });
      if (!room.guest) {
        track.querySelector('[data-do=fear-down]').disabled=t.fear===0;
        track.querySelector('[data-do=fear-up]').disabled=t.fear===12;
      }
      launch.disabled=room.guest && !room.canAct();
    }
    if (restore && (!room.guest || room.canPlay())) {
      restore=false;
      try {
        const saved=JSON.parse(sessionStorage.getItem(key));
        if (saved && RoomState.valid(saved.id) && RollRules.valid(saved.roll,saved.gm) &&
            !(room.guest && (saved.gm || saved.seat!==room.mine || room.lastRoll===saved.id))) {
          const dice=RollRules.pool(saved.roll);
          if (!Array.isArray(saved.rolls) || saved.rolls.length>8 || !saved.rolls.every(row=>
            Array.isArray(row) && row.length===dice.length &&
            row.every((n,i)=>Number.isInteger(n) && n>=1 && n<=dice[i].sides))) delete saved.rolls;
          if (!Number.isInteger(saved.count) || saved.count<1 || saved.count>6) saved.count=1;
          if (!Array.isArray(saved.targets)) delete saved.targets;
          else saved.targets=dice.filter(d=>saved.targets.includes(d.key)).map(d=>d.key);
          draft=saved;
          dialog.showModal();
          tilt.sync();
          resultPanel();
        } else remember();
      } catch { remember(); }
    }
    if (!dialog.open) return;
    if (room.guest && draft?.id && room.lastRoll===draft.id) return close();
    if (dialog.dataset.phase==='result') updateResult();
    if (dialog.dataset.phase==='setup') updateSetup();
  }
  room.refreshDice=refresh;
  room.rollError=(id,message)=>{
    if (draft?.id!==id) return;
    busy=false;
    clearTimeout(timer);
    error=message;
    updateResult();
  };
  function open() {
    if (!table().diceEnabled || dialog.open || room.guest && !room.canAct()) return;
    const t=table(), selected=t.room&&!room.guest?-1:t.selected;
    const names=[[-1,'主持人'],...t.players.slice(0,t.playerCount).map((p,i)=>[i,p.name])];
    const identity=room.guest?`<b>${esc(room.own().name)}</b>`:
      `<select name="roller" aria-label="掷骰者">${options(names,selected)}</select>`;
    dialog.dataset.phase='setup';
    dialog.innerHTML=`<form class="dice-panel">
      ${heading(`<h2 id="diceTitle"></h2><canvas aria-hidden="true"></canvas>
        <div class="pool-key"></div><div class="dice-identity">${identity}</div>`,'setup-heading')}
      <div class="dice-controls">
      <div class="dice-body">
        <div class="roll-top"><b>掷骰准备</b>${btn('close','关闭',glyph('close'),'dice-close')}</div>
        <div class="roll-modifiers"></div>
        ${counter('bonus','额外加值')}
        <div class="roll-edges">
          ${check('advantage','优势',1,'+1D6','earlier')}${check('disadvantage','劣势',-1,'−1D6','later')}
        </div>
        <div class="roll-effects"></div>
        ${btn('effect','添加效应',glyph('plus')+'添加效应')}
        <div class="dice-error" role="alert"></div>
      </div>
      <button class="roll-submit" type="submit">${glyph('polyhedron')}<b>掷骰</b><span></span></button>
      </div>
    </form>`;
    printSky($('.dice-heading'));
    const form=$('form');
    form.oninput=updateSetup;
    form.onsubmit=e=>{ e.preventDefault(); start(); };
    if (!room.guest) form.elements.roller.onchange=()=>choose(+form.elements.roller.value);
    dialog.showModal();
    tilt.sync();
    choose(selected);
  }
  function drawStill() {
    const canvas=$('.dice-heading canvas');
    if (!canvas || !draft) return;
    const r=draft.roll;
    Dice3D.still(canvas,r?.faces || (draft.gm?[20]:[12,8]),r?.edge,!r);
  }
  window.addEventListener('resize',drawStill);
  document.fonts.ready.then(drawStill);
  async function choose(index) {
    const gm=index===-1, p=gm?null:room.guest?room.own():table().players[index];
    const linkId=gm?undefined:link(p)?.id;
    const active=draft={gm,index,linkId,name:gm?'主持人':p.name,seat:p?.seat,previous:room.lastRoll};
    $('#diceTitle').textContent=gm?'二十面骰':'二元骰';
    $('.pool-key').innerHTML=gm?'<span>1D20</span>':
      `<span class="hope">${glyph('hope')}希望 D12</span><span class="fear">${glyph('dread')}恐惧 D12</span>`;
    drawStill();
    const box=$('.roll-modifiers');
    box.textContent=linkId?'正在读取人物卡…':'';
    updateSetup();
    if (!linkId) return;
    try {
      const data=await links.request('modifiers',{id:linkId});
      if (draft!==active || active.roll) return;
      if (data.id!==linkId) throw Error('人物卡已更改');
      const names=['敏捷','力量','灵巧','本能','风度','知识'];
      const number=v=>/^[+-]?\d{1,3}$/.test(String(v).trim())?Number(v):null;
      const traits=data.traits.map((v,i)=>[names[i],number(v)]).filter(([,v])=>v!=null);
      const exp=data.experiences.slice(0,5).map(([n,v])=>[String(n??'').trim(),number(v)]).filter(([n])=>n);
      box.innerHTML=(traits.length?`<div class="roll-traits">${traits.map(([n,v])=>check('trait',n,v,signed(v))).join('')}</div>`:'')+
        (exp.length?`<div class="exp-title"><b>经历</b>${rule}<span>每项 1 希望</span><span class="hope"></span></div>
          <div class="roll-exp">${exp.map(([n,v])=>check('experience',n,v??'',v===null?'未填':signed(v))).join('')}</div>`:'');
      updateSetup();
    } catch(e) {
      if (draft===active && !active.roll) box.textContent=e.message+'，可手动填入加值';
    }
  }
  function addEffect() {
    $('.roll-effects').insertAdjacentHTML('beforeend',`<div class="roll-effect">
      <input type="checkbox" checked aria-label="使用效应"><input type="text" placeholder="效应名称" maxlength="32" aria-label="效应名称">
      <input type="number" value="1" min="-999" max="999" required aria-label="效应加值">
      ${btn('remove','移除效应',glyph('close'))}</div>`);
    $('.roll-effect:last-child input[type=text]').focus();
    updateSetup();
  }
  const checked=name=>[...dialog.querySelectorAll('input[name="'+name+'"]:checked')];
  const cost=()=>checked('experience').length;
  function setupValues() {
    const f=$('form').elements;
    let bonus=Number(f.bonus.value);
    for (const field of [...checked('experience'),...checked('trait')]) bonus+=+field.value;
    for (const row of dialog.querySelectorAll('.roll-effect')) {
      const field=row.querySelector('input[type=number]');
      field.disabled=!row.querySelector('input').checked;
      if (!field.disabled) bonus+=Number(field.value);
    }
    const advantage=Number(f.advantage.checked)-Number(f.disadvantage.checked);
    return {bonus,advantage};
  }
  function updateSetup(e) {
    if (draft?.roll || !draft) return;
    if (e?.target.name==='trait' && e.target.checked)
      for (const box of checked('trait')) if (box!==e.target) box.checked=false;
    const hope=player()?.values[3][0] || 0;
    if ($('.exp-title')) {
      $('.exp-title .hope').innerHTML=glyph('hope')+hope;
      for (const box of dialog.querySelectorAll('[name=experience]')) box.disabled=!box.value || !box.checked && cost()>=hope;
    }
    const {bonus,advantage}=setupValues();
    const cancel=!advantage && checked('advantage').length;
    const invalid=problem() || (Math.abs(bonus)>9999?'加值总和超出范围':'');
    $('.dice-error').textContent=invalid;
    $('.roll-submit').disabled=!!invalid;
    $('.roll-submit span').textContent=(draft.gm?'1D20':'2D12')+
      (advantage===1?' + 1D6':advantage===-1?' − 1D6':cancel?' · 优劣抵消':'')+
      (bonus?' '+signed(bonus):'');
  }
  function start() {
    if (busy || draft.roll || problem()) return;
    const {bonus,advantage}=setupValues();
    draft.id=RoomState.token();
    draft.roll={faces:RollRules.mainDice(draft.gm),edge:advantage?advantage*RollRules.die(6):0,
      bonus,cost:cost(),force:'',delta:0,clearStress:true};
    draft.targets=RollRules.pool(draft.roll).filter(d=>d.key!=='edge').map(d=>d.key);
    draft.count=1;
    animate([RollRules.pool(draft.roll)]);
  }
  async function animate(batches) {
    busy=true;
    error='';
    remember();
    dialog.dataset.phase='rolling';
    dialog.innerHTML='<canvas class="dice-table" id="diceTitle" aria-label="正在掷骰"></canvas>';
    try { await Dice3D.toss($('.dice-table'),batches); }
    finally { busy=false; resultPanel(); }
  }
  const modes={replace:'重掷',high:'重掷取高',low:'重掷取低'};
  function rollAgain(mode) {
    const {roll,targets,count,each}=draft;
    if (!targets.length || !$('#roll-count').validity.valid) return;
    const {rolls,batches,combined}=RollRules.reroll(roll,targets,count,mode,each);
    draft.rolls=rolls;
    draft.combined=combined;
    animate(batches);
  }
  function resultPanel() {
    const {gm,roll:r}=draft;
    const dice=RollRules.pool(r);
    draft.targets??=dice.filter(d=>d.key!=='edge').map(d=>d.key);
    draft.count??=1;
    dialog.dataset.phase='result';
    const overrides=[['','按骰面','polyhedron'],['hope','改为希望','hope'],['fear','改为恐惧','dread']];
    const modeIcons={replace:'reroll',high:'earlier',low:'later'};
    const targets=dice.map(d=>check('target',d.name,d.key,'D'+d.sides)).join('');
    dialog.innerHTML=`<div class="dice-panel">
      ${heading(`<div class="result-who">${glyph('polyhedron')}<b>${esc(draft.name)}</b></div>
        <canvas aria-hidden="true"></canvas>
        <div class="roll-ticket">
          <h2 id="diceTitle" aria-live="polite"><strong></strong><span></span></h2>
          <div class="crit-note">希望结果 · 必定成功</div>
          <div class="roll-math"></div>
        </div>`,'result-heading')}
      <div class="dice-controls">
        <div class="dice-body">
          <div class="roll-top"><b>调整结果</b>${gm?'':btn('swap','交换二元骰',glyph('exchange')+'交换骰面')}</div>
          ${gm?'':`<div class="roll-buttons overrides">${overrides.map(([v,name,icon])=>btn('force',name,glyph(icon)+name,'',`data-force="${v}"`)).join('')}</div>`}
          ${counter('delta','点数增减',r.delta)}
          <div class="roll-subhead"><b>重掷</b>${rule}</div>
          <div class="roll-targets">${targets}</div>
          <div class="roll-config">
            ${counter('count','次数',draft.count)}
            <select name="compare" aria-label="取值方式">
              <option value="total">按总值</option><option value="each">逐骰取值</option>
            </select>
          </div>
          <div class="roll-buttons rerolls">${Object.entries(modes).map(([v,name])=>btn('reroll',name,glyph(modeIcons[v])+name,'',`data-mode="${v}"`)).join('')}</div>
          <div class="roll-comparison"></div>
          <div class="roll-impact">
            <div class="roll-changes" aria-live="polite"></div>
            <label class="clear-stress" hidden><input type="checkbox" name="clearStress">清除 1 点压力</label>
          </div>
          <div class="dice-error" role="alert"></div>
        </div>
        ${btn('confirm','确认结果',glyph('checkmark')+'<b>确认结果</b>','roll-submit')}
      </div>
    </div>`;
    printSky($('.dice-heading'));
    const count=$('#roll-count');
    count.min=1;
    count.max=6;
    for (const field of dialog.querySelectorAll('[name=target]')) field.checked=draft.targets.includes(field.value);
    $('.dice-controls').oninput=e=>{
      const field=e.target;
      if (field.name==='clearStress') r.clearStress=field.checked;
      if (field.name==='target') draft.targets=checked('target').map(box=>box.value);
      if (field.name==='compare') draft.each=field.value==='each';
      if (field.name==='count' && field.validity.valid) draft.count=field.valueAsNumber;
      if (field.name==='delta' && field.validity.valid) r.delta=field.valueAsNumber;
      updateResult();
    };
    drawStill();
    updateResult();
    dialog.scrollTop=0;
    const body=$('.dice-body');
    if (draft.rolls || !$('.clear-stress').hidden) body.scrollTop=body.scrollHeight;
    dialog.focus({preventScroll:true});
  }
  function updateResult() {
    const {roll:r,gm,targets,rolls}=draft;
    const {kind,total}=RollRules.result(r);
    const issue=problem();
    const dice=RollRules.pool(r);
    dialog.dataset.outcome=kind;
    dialog.classList.toggle('long-total',String(total).length>3);
    $('#diceTitle strong').textContent=total;
    $('#diceTitle span').textContent=gm?'点':titles[kind];
    const terms=dice.map(d=>[d.key,d.key==='gm'?'D20':d.name,d.key==='edge'?signed(d.value*d.sign):d.value]);
    if (r.bonus) terms.push(['','加值',signed(r.bonus)]);
    if (r.delta) terms.push(['','调整',signed(r.delta)]);
    $('.roll-math').innerHTML=terms.map(([key,name,v])=>`<span class="${key}">${name}<strong>${v}</strong></span>`).join('');
    for (const b of dialog.querySelectorAll('[data-force]')) b.setAttribute('aria-pressed',b.dataset.force===r.force);
    if (rolls) {
      const box=$('.roll-comparison');
      const current=dice.map(d=>d.value);
      const key=JSON.stringify([rolls,current,r.delta]);
      if (box.dataset.values!==key) {
        box.dataset.values=key;
        const picked=rolls.findIndex(row=>RoomState.equal(row,current));
        box.innerHTML=rolls.map((row,i)=>{
          const label=draft.combined && i===rolls.length-1?'组合':i?'第 '+i+' 组':'原骰';
          const points=RollRules.diceTotal(dice,row)+r.bonus+r.delta;
          const values=row.map((v,j)=>`<span class="${dice[j].key}">${dice[j].sign<0?'−':''}${v}</span>`).join(' ');
          return btn('pick-roll',label+'合计 '+points+' 点',`<small>${label}<strong>${points}</strong></small><b>${values}</b>`,'',
            `data-pick="${i}" aria-pressed="${i===picked}"`);
        }).join('');
      }
    }
    const changes=gm || issue?[]:settlement(table(),player(),r).changes;
    const impact=$('.roll-changes');
    impact.textContent=changes.join(' · ');
    if (changes.length) impact.insertAdjacentHTML('afterbegin',glyph(kind==='fear'?'dread':'hope'));
    $('.clear-stress').hidden=kind!=='critical' || !!issue || !player()?.values[2][0];
    $('[name=clearStress]').checked=r.clearStress!==false;
    const invalid=!$('#roll-delta').validity.valid;
    const offline=room.guest && room.mine && !room.canPlay();
    $('.dice-error').textContent=invalid?'请输入 −999 至 999 的整数':offline?'等待重新连接，结果已保留':
      issue?issue+'，确认后不结算资源':error;
    for (const b of dialog.querySelectorAll('button,input,select')) b.disabled=busy;
    const count=$('#roll-count');
    const badCount=!count.validity.valid;
    if (!busy && badCount) $('.dice-error').textContent='重掷次数为 1 到 6 次';
    for (const b of dialog.querySelectorAll('[data-mode]')) b.disabled=busy || !targets.length || badCount || invalid;
    const canCompare=targets.length>1 || r.edge<0 && targets.includes('edge');
    $('[name=compare]').value=draft.each && canCompare?'each':'total';
    $('[name=compare]').disabled=busy || !canCompare;
    count.previousElementSibling.disabled=busy || draft.count<=1;
    count.nextElementSibling.disabled=busy || draft.count>=6;
    const submit=$('[data-do=confirm]');
    submit.disabled=busy || invalid || !!offline;
    submit.querySelector('b').textContent=busy?'等待主持端确认':issue && !offline?'确认结果 · 不结算':'确认结果';
    remember();
  }
  function confirmResult() {
    const {roll:r,gm,id,previous}=draft;
    if (busy || !RollRules.valid(r,gm) || !$('#roll-delta').validity.valid) return;
    if (problem()) return close();
    if (room.guest) {
      busy=true;
      error='';
      updateResult();
      room.send({type:'roll',roll:r,id,previous,binding:room.bound()?.binding});
      timer=setTimeout(()=>room.rollError(id,'未收到确认，请重试'),10000);
    } else {
      const outcome=settlement(table(),gm?null:player(),r);
      close();
      if (!gm || table().room) change(outcome.apply,outcome.message,'scene',outcome.notice);
      else toast(outcome.message,null,outcome.notice);
    }
  }
  return {refresh,open};
}

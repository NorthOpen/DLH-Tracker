function roomPanel({room,table,modal,sheet,esc,btn,nameInput,desk,studio,openStudio,characterButton,backup,canSave}) {
  const button=desk.querySelector('#roomBadge');
  const menu=desk.querySelector('#options [data-do=room]');
  const mark=glyph('broadcast');
  const skyline=`<svg class="room-sky" aria-hidden="true" viewBox="0 0 300 100" fill="currentColor">
    <g fill="none" stroke="currentColor" stroke-width=".7" opacity=".3">
      <circle cx="190" cy="29" r="14"/><circle cx="190" cy="29" r="21"/><circle cx="190" cy="29" r="23"/>
      <circle cx="190" cy="29" r="39"/><circle cx="190" cy="29" r="61"/><circle cx="190" cy="29" r="65"/>
      <path d="M30 84 190 29 90 100M140 100 190 29 165 100M209 100 190 29 263 100M290 83 190 29 300 58M88 0 190 29 286 0M24 29H300"/>
    </g>
    <path opacity=".15" d="M0 100v-9h35V80h20v9h12V68h4v-7h11v7h4v13h8V52h8v-5h5v5h8v25h25V52h5V41h3v-9h1v9h4v11h4v10h14v14h34V57h12V42h14v14h13V34h6v-9h3v9h6v43h10V62h13v18h18v20Z"/>
    <path opacity=".45" d="M58 100v-9h33V78h19V64h7V51h2v13h6v16h7v-8h10v16h12V68h17v12h42V69h20v-8h4V46h4v15h6v23h18V72h11v17h24v11Z"/>
    <path d="m190 17 2 10 9 2-9 2-2 10-2-10-9-2 9-2zM190 38l3 21h3v10h4v13h5v18h-30V82h5V69h4V59h3zM126 21l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM232 9l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
    <path fill="var(--sheet)" d="M0 100v-2h53v-4h27v-6h16V74h8v12h17v6h14V80h9v-6h6v6h10V63h3V51h2v12h4v19h4v8h21v-7h4v11h14V75h8V55h3V42h2v13h4v20h2v17h12V72h9v12h10V63h5V49h2v14h7v25h24v12Z"/>
    <path fill="none" stroke="var(--sheet)" stroke-width="2" d="M190 72v28m-5-28v28m10-28v21"/>
    <path opacity=".75" d="M149 84h2v10h-2zm14-17h2v11h-2zm58-7h1v14h-1zm4 0h1v14h-1zm22 17h2v10h-2z"/>
  </svg>`;
  const labels={starting:'正在连接',waiting:'等待主持人',offline:'服务未连接',identify:'申请加入',
    pending:'等待入座',removed:'已离席',storage:'本机存储不可用',busy:'另一窗口正在主持',invalid:'邀请链接无效',full:'房间已满'};
  const active=()=>modal.open && modal.dataset.kind==='room';
  const pending=()=>[...room.peers].filter(p=>p.request);
  const online=m=>[...room.peers].some(p=>p.token===m.token);
  let last='';
  const service=()=>location.protocol==='file:'?'请双击项目目录的「联机服务.cmd」，启动后自动连接。':
    '请检查联机服务与网络，恢复后将自动重连。';
  function heading(role,title,detail='') {
    return skyline+`<span class="room-kicker">${mark}${role}${detail?`<i></i>${esc(detail)}`:''}</span><span class="room-title">${esc(title)}</span>`;
  }
  function lobby() {
    const form=sheet(heading('异锁之心','联机房间'),
      `<div class="room-modes" role="group" aria-label="联机方式">
        ${btn('host','主持开团',glyph('crown')+'主持开团','','aria-pressed="true"')}
        ${btn('join','加入房间',glyph('link')+'加入房间','','aria-pressed="false"')}
      </div>
      <div class="room-create">${nameInput('异锁之心','战役名称')}
        <p class="room-note">沿用当前桌面，座位保存在本机。你离线后，玩家只能查看。</p>
      </div>
      <div class="room-enter" hidden>
        <label>邀请链接<input name="invite" type="url" autocomplete="off" autocapitalize="none" spellcheck="false" required disabled placeholder="粘贴主持人发来的链接"></label>
        <p class="room-note">进入房间后，向主持人申请入座。</p>
      </div>`, '创建房间',(_,v)=>{
        if (v.invite!==undefined) {
          let link;
          try { link=new URL(v.invite.trim()); } catch { throw Error('请粘贴完整的房间邀请链接'); }
          if (!['http:','https:'].includes(link.protocol) || link.username || link.password ||
              link.pathname!=='/' || link.search || !/^#room=[a-f0-9]{64}$/.test(link.hash))
            throw Error('请粘贴完整的房间邀请链接');
          if (link.origin!==location.origin && !confirm('即将前往 '+link.origin+'，请确认这是主持人提供的站点。')) return false;
          location.assign(link.href);
          return;
        }
        if (!canSave()) throw Error('请先恢复本机存储');
        room.create(v.name);
        return false;
      },null,'room');
    const {name,invite}=form.elements;
    const mode=form.querySelector('.room-modes');
    mode.onclick=e=>{
      const b=e.target.closest('button');
      if (!b) return;
      const join=b.dataset.do==='join';
      for (const item of mode.children) item.setAttribute('aria-pressed',String(item===b));
      form.querySelector('.room-create').hidden=name.disabled=join;
      form.querySelector('.room-enter').hidden=invite.disabled=!join;
      form.querySelector('.message').textContent='';
      form.querySelector('[type=submit]').textContent=join?'进入房间':'创建房间';
      (join?invite:name).select();
    };
    name.select();
  }
  function show() {
    if (room.guest) return join();
    const t=table();
    if (!t.room) return lobby();
    const members=t.room.members, waiting=pending();
    const live=room.status==='online';
    const link=live && room.invite;
    const count=members.filter(online).length+1;
    const busy=room.status==='busy';
    const sharing=link?`<div class="room-invite">
        <div><h3>邀请玩家</h3>
          <input aria-label="邀请链接" readonly value="${esc(link)}">
          ${btn('copy-room','复制邀请链接',glyph('duplicate')+'复制邀请链接')}
        </div>
        <button type="button" class="room-code" aria-label="放大邀请二维码" aria-expanded="false" title="放大邀请二维码">
          <img alt="房间邀请二维码" src="${esc(room.qr)}">
        </button></div>`:'';
    const options=t.players.slice(0,t.playerCount).map((p,i)=>p.link || members.some(m=>m.seat===p.seat)?'':
      `<option value="${i}">${esc(p.name)}</option>`).join('');
    const queue=waiting.map(({request},i)=>`<div class="seat-row">
      <b title="${esc(request.name)}">${esc(request.name)}</b>
      <select aria-label="分配角色">${request.player?'':options}<option value="new">＋ ${esc(request.player?.name || '新角色')}</option></select>
      <button type="button" data-approve="${i}" aria-label="允许${esc(request.name)}入座">入座</button></div>`).join('');
    const list=members.map((m,i)=>{
      const index=t.players.findIndex(p=>p.seat===m.seat);
      const present=online(m)?'在线':'离线';
      const role=(t.players[index]?.name || '未分配')+(index>=t.playerCount?' · 候补':'');
      return `<div class="seat-row"><b title="${esc(m.name)} · ${present}"><i class="seat-dot ${online(m)?'lit':''}" role="img" aria-label="${present}"></i>${esc(m.name)}</b>
        <span title="${esc(role)}">${esc(role)}</span>
        <button type="button" data-revoke="${i}" aria-label="移出${esc(m.name)}">移出</button></div>`;
    }).join('');
    const status=live?count+' 人在线':labels[room.status] || '正在连接';
    const presence=live?`<section class="room-members"><h3>房间成员 <strong>${count} / ${members.length+1}</strong></h3>
      <div class="seat-row room-owner"><b><i class="seat-dot lit"></i>主持人</b><span>你</span><span>在线</span></div>${list}</section>`:'';
    const form=sheet(heading('主持人',t.room.name,status),
      (queue?`<section class="room-queue"><h3>申请入座 <strong>${waiting.length}</strong></h3>${queue}</section>`:'')+
      sharing+(room.status==='offline'?'<p class="room-note">'+service()+'</p>':'')+
      (busy?'<p class="room-note">接管后，原窗口会停止主持。邀请链接和角色归属保持不变。</p>':presence),
      busy?'接管主持':'完成',()=>{
        if (!busy) return;
        if (confirm('在当前窗口继续主持「'+t.room.name+'」？原窗口将停止主持。')) room.takeover();
        return false;
      },busy?null:['解散房间',()=>{
        if (confirm('解散后旧链接和角色归属将失效。战役桌面会保留。')) room.end();
      }],'room');
    form.querySelector('.cancel').hidden=!busy;
    const code=form.querySelector('.room-code');
    if (code) code.onclick=()=>{
      const zoom=code.getAttribute('aria-expanded')!=='true';
      code.setAttribute('aria-expanded',String(zoom));
      code.setAttribute('aria-label',code.title=(zoom?'缩小':'放大')+'邀请二维码');
      if (zoom) code.scrollIntoView({block:'nearest'});
    };
    form.querySelectorAll('[data-approve]').forEach(b=>{
      const peer=waiting[b.dataset.approve];
      const select=b.parentElement.querySelector('select');
      if ([...select.options].some(o=>o.value===peer.choice)) select.value=peer.choice;
      select.onchange=()=>{ peer.choice=select.value; };
    });
    form.querySelector('.cancel').insertAdjacentHTML('beforebegin',btn('room-backup','备份房间',glyph('down')+'备份房间','room-backup'));
    form.onclick=async e=>{
      const b=e.target.closest('button');
      if (!b) return;
      try {
        if (b.dataset.do==='room-backup' && confirm('备份含完整战役、卡库、主持凭据与座位。请私下保存，不要发给玩家。')) backup(true);
        if (b.dataset.do==='copy-room') {
          const input=form.querySelector('[readonly]');
          try { await navigator.clipboard.writeText(link); }
          catch {
            input.select();
            if (!document.execCommand('copy')) throw Error('请手动复制已选中的链接');
          }
          b.innerHTML=glyph('checkmark')+'已复制链接';
          b.classList.add('copied');
          b.setAttribute('aria-label','已复制链接');
        }
        if (b.hasAttribute('data-approve')) room.admit(waiting[b.dataset.approve],b.parentElement.querySelector('select').value);
        if (b.hasAttribute('data-revoke')) {
          const m=members[b.dataset.revoke];
          if (confirm('移出「'+m.name+'」并解除角色归属？')) room.remove(m);
        }
      } catch (error) { form.querySelector('.message').textContent=error.message; }
    };
  }
  function cardChoice(applying,bound) {
    return `<div class="bring-sheet" hidden>
      <div class="room-card-head"><h3>本团人物卡</h3>
        ${btn('characters','打开车卡器',glyph('dossier')+'车卡器','room-studio')}
      </div>
      ${applying?`<div class="room-modes" role="group" aria-label="人物卡来源">
        ${btn('assign','由主持分配',glyph('people-fill')+'主持分配','','aria-pressed="true"')}
        ${btn('pick','选择本机人物卡',glyph('cards')+'自选人物卡','','aria-pressed="false"')}
      </div>`:`<div class="room-bond">
        <span>${bound?esc(room.user.link.name):'未关联本机存档'}</span>
        ${btn('pick','选择本机人物卡',bound?'更换人物卡':'关联人物卡','','aria-expanded="false"')}
        ${bound?btn('unbind','取消关联','解除'):''}</div>`}
      <fieldset class="room-picker" disabled hidden>
        <select name="sheetId" aria-label="本团人物卡" ${applying?'required':''}></select>
        <div class="room-card-preview" role="status"></div>
        ${applying?'<p class="room-note">入座后，资源变化会写回这份存档。</p>':''}
        ${applying?'':btn('bind','确认关联这张人物卡','确认关联')}
      </fieldset>
    </div>`;
  }
  function setupCards(form,applying,bound) {
    const box=form.querySelector('.bring-sheet');
    if (!box) return;
    box.hidden=characterButton.hidden;
    const picker=box.querySelector('.room-picker'), select=form.elements.sheetId;
    const preview=box.querySelector('.room-card-preview');
    const pick=box.querySelector('[data-do=pick]'), assign=box.querySelector('[data-do=assign]');
    const action=applying?form.querySelector('[type=submit]'):box.querySelector('[data-do=bind]');
    const error=form.querySelector('.message');
    let revision=0;
    const current=n=>form.isConnected && active() && revision===n;
    async function inspect() {
      const n=++revision;
      action.disabled=true;
      error.textContent='';
      preview.textContent=select.value?'读取人物卡…':'';
      if (!select.value) return;
      try {
        const p=await room.readCard(select.value);
        if (!current(n)) return;
        const stats=p.values.map(([v,max],i)=>{
          const [icon,name,color]=Campaign.ratings[i];
          return `<span title="${name}" aria-label="${name} ${v}/${max}" style="color:${color}">${glyph(icon)}${v}<small>/${max}</small></span>`;
        }).join('');
        preview.innerHTML=`<div class="room-portrait">${p.art?'<img alt="">':glyph('dossier')}</div>
          <div><b>${esc(p.name)}</b><div class="room-card-stats">${stats}</div></div>`;
        if (p.art) preview.querySelector('img').src=p.art;
        action.disabled=false;
      } catch (err) { if (current(n)) preview.textContent=err.message; }
    }
    async function refresh() {
      const n=++revision;
      const previous=select.value || (bound?room.user.link.id:'');
      action.disabled=select.disabled=true;
      preview.textContent=error.textContent='';
      select.replaceChildren(new Option('读取本机存档…',''));
      try {
        const {saves,activeId}=await room.listCards();
        if (!current(n)) return;
        select.replaceChildren(new Option(saves.length?'选择本机存档':'请先在车卡器创建或导入人物卡',''));
        for (const {id,name,saveName} of saves) {
          const label=(name || '未命名')+' · '+saveName+(id===activeId?'（当前）':'');
          select.add(new Option(label,id));
        }
        select.disabled=!saves.length;
        const index=previous?saves.findIndex(save=>save.id===previous):saves.length===1?0:-1;
        select.selectedIndex=index+1;
        await inspect();
      } catch (err) {
        if (!current(n)) return;
        select.replaceChildren(new Option('未能读取存档',''));
        preview.textContent=err.message;
      }
    }
    function choose(local) {
      if (local===!picker.hidden) {
        if (local && select.disabled) refresh();
        return;
      }
      revision++;
      error.textContent='';
      picker.hidden=picker.disabled=!local;
      if (applying) {
        pick.setAttribute('aria-pressed',String(local));
        assign.setAttribute('aria-pressed',String(!local));
      } else pick.setAttribute('aria-expanded',String(local));
      if (local) refresh();
      else action.disabled=false;
    }
    pick.onclick=()=>choose(applying || picker.hidden);
    if (assign) assign.onclick=()=>choose(false);
    select.onchange=inspect;
    box.querySelector('.room-studio').onclick=()=>{
      openStudio();
      studio.addEventListener('close',()=>{
        if (form.isConnected && active() && !picker.hidden) refresh();
      },{once:true});
    };
    if (!applying) {
      action.onclick=async()=>{
        action.disabled=select.disabled=true;
        try { await room.bind(select.value); }
        catch (err) { error.textContent=err.message; }
        finally { action.disabled=select.disabled=false; }
      };
      const unbind=box.querySelector('[data-do=unbind]');
      if (unbind) unbind.onclick=room.unbind;
    }
  }
  // 热度和战损随时会更新，不重建玩家正在填写的选卡面板。
  let guestView;
  const guestViewKey=()=>JSON.stringify([room.status,room.name,room.mine,room.own()?.name,room.binding,room.user?.link?.binding]);
  function join() {
    guestView=guestViewKey();
    const applying=['identify','removed'].includes(room.status);
    const mine=room.own();
    const bound=room.user?.link && room.user.link.binding===room.binding;
    const live=room.status==='online';
    const content=applying?nameInput(room.user?.name || '','你的称呼')+cardChoice(true,false):
      `<div class="room-presence"><i class="seat-dot ${live?'lit':''}"></i>
        <b>${esc(mine?.name || room.user?.application?.name || '玩家')}</b>
        <span>${live?(mine?'已入座':'候补'):room.mine?'只读':labels[room.status] || '正在连接'}</span></div>`+
      (live && mine?cardChoice(false,bound):'')+
      (!live && room.mine?'<p class="room-note">你正在查看上次同步的桌面。重连后自动更新。</p>':'')+
      (room.status==='pending'?'<p class="room-note">主持人确认座位后，你会自动进入桌面。</p>':'')+
      (room.status==='offline'?'<p class="room-note">'+service()+'</p>':'');
    const title=applying?'加入战役':room.status==='pending'?'等待主持人确认':room.name || '联机房间';
    const detail=live?'主持在线':applying?'申请入座':room.mine?'等待重连':'';
    const form=sheet(heading('玩家',title,detail),content,applying?'申请入座':room.mine?'返回桌面':'关闭',(_,v)=>{
      if (!applying) return;
      const submit=form.querySelector('[type=submit]');
      submit.disabled=true;
      const local=!form.querySelector('.room-picker').disabled;
      const choices=form.querySelectorAll('.bring-sheet button,.bring-sheet select');
      for (const el of choices) el.disabled=true;
      room.apply(v.name.trim(),local?v.sheetId || '':false).catch(error=>{
        submit.disabled=false;
        for (const el of choices) el.disabled=false;
        form.querySelector('.message').textContent=error.message;
      });
      return false;
    },null,'room');
    if (!applying) form.querySelector('.cancel').hidden=true;
    setupCards(form,applying,bound);
    if (applying) form.elements.name.focus();
  }
  function badgeText(t,waiting) {
    if (!room.guest && !t?.room) return ['联机房间','联机'];
    if (waiting) return [waiting+' 人待入座',waiting+' 待审'];
    if (room.status==='online') {
      if (room.guest) return [room.own()?'已入座':'候补'];
      const count=t.room.members.filter(online).length+1;
      return [count+' 人在线',count+' 在线'];
    }
    if (room.guest && room.mine) return ['只读'];
    const compact={offline:'断线',identify:'入座',pending:'待审',removed:'离席',waiting:'等待',
      starting:'连接中',busy:'接管',storage:'存储异常',invalid:'无效',full:'已满'};
    return [labels[room.status] || '正在连接',compact[room.status] || '连接中'];
  }
  room.update=()=>{
    const guest=room.guest, t=table(), activeRoom=guest || !!t?.room;
    const waiting=pending().length;
    const live=room.status==='online';
    const [label,short=label]=badgeText(t,waiting);
    desk.classList.toggle('guest',guest);
    desk.classList.toggle('spectator',guest && !room.canPlay());
    desk.classList.toggle('no-view',guest && !room.mine);
    if (guest) {
      for (const b of desk.querySelectorAll('#heat button,.wing button,.actor-name,.stat-title,#patron button')) {
        b.tabIndex=-1;
        b.setAttribute('aria-disabled','true');
      }
      for (const b of desk.querySelectorAll('.stat .amount')) {
        const enabled=room.canPlay() && !!b.closest('.mine');
        b.tabIndex=enabled?0:-1;
        b.setAttribute('aria-disabled',String(!enabled));
      }
      for (const b of desk.querySelectorAll('[data-do=use]')) b.disabled=!room.canPlay();
    }
    const visible=room.status==='busy'?'接管主持':waiting?waiting+' 待入座':label.length>5?short:label;
    button.hidden=false;
    button.classList.toggle('connected',live);
    button.classList.toggle('attention',!!waiting);
    button.classList.toggle('disconnected',activeRoom && !live && !['starting','pending','identify'].includes(room.status));
    const title=activeRoom?'联机房间 · '+label:'联机房间';
    if (button.title!==title) {
      button.innerHTML=mark+'<b>'+esc(visible)+'</b><span>'+esc(short)+'</span>';
      button.title=title;
      button.setAttribute('aria-label',title);
      menu.innerHTML=mark+'联机房间'+(activeRoom?'<small>'+esc(label)+'</small>':'');
    }
    const was=last;
    last=room.status;
    if (guest && live && was!=='online' && active()) modal.close();
    else if (active() && (!guest || guestView!==guestViewKey()) || guest && !room.mine && room.status!==was && !modal.open) show();
  };
  return show;
}

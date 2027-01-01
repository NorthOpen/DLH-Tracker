function roomPanel({room,table,modal,sheet,esc,btn,check,nameInput,desk,openStudio,characterButton,backup,canSave}) {
  const button=desk.querySelector('#roomBadge');
  const menu=desk.querySelector('#options [data-do=room]');
  const gear=desk.querySelector('#gear');
  const mark=glyph('link');
  const labels={starting:'正在连接',waiting:'等待主持人',offline:'服务未连接',identify:'申请加入',
    pending:'等待入座',removed:'已离席',storage:'本机存储不可用',busy:'另一窗口正在主持',invalid:'邀请链接无效',full:'房间已满'};
  const active=()=>modal.open && modal.dataset.kind==='room';
  const pending=()=>[...room.peers].filter(p=>p.request);
  const online=m=>[...room.peers].some(p=>p.token===m.token);
  let last='';
  const service=()=>location.protocol==='file:'?'请双击项目目录的「联机服务.cmd」，启动后自动连接。':
    '请检查联机服务与网络，恢复后将自动重连。';
  function show() {
    if (room.guest) return join();
    const t=table();
    if (!t.room) {
      const form=sheet('开设房间',nameInput('异锁之心','战役名称')+
        '<p class="room-note">沿用当前桌面。房间与座位保存在本机，主持离线时玩家只读。</p>',
        '创建房间',(_,v)=>{
          if (!canSave()) throw Error('请先恢复本机存储');
          room.create(v.name);
          return false;
        },null,'room');
      form.elements.name.select();
      return;
    }
    const members=t.room.members, waiting=pending();
    const link=room.invite;
    const sharing=link?`<div class="room-invite">
        <img alt="房间邀请二维码" src="${esc(room.qr)}">
        <div><small>${members.filter(online).length} 人在线　/　${members.length} 个座位</small>
          <input aria-label="邀请链接" readonly value="${esc(link)}">
          ${btn('copy-room','复制邀请链接',mark+'复制邀请链接')}
        </div></div>`:'';
    const options=t.players.slice(0,t.playerCount).map((p,i)=>p.link || members.some(m=>m.seat===p.seat)?'':
      `<option value="${i}">${esc(p.name)}</option>`).join('');
    const queue=waiting.map(({request},i)=>`<div class="seat-row">
      <b>${esc(request.name)}</b>
      <select aria-label="分配角色">${request.player?'':options}<option value="new">＋ ${esc(request.player?.name || '新角色')}</option></select>
      <button type="button" data-approve="${i}">入座</button></div>`).join('');
    const list=members.map((m,i)=>{
      const index=t.players.findIndex(p=>p.seat===m.seat);
      return `<div class="seat-row"><b><i class="seat-dot ${online(m)?'lit':''}"></i>${esc(m.name)}</b>
        <span>${esc(t.players[index]?.name || '未分配')}${index>=t.playerCount?' · 候补':''}</span>
        <button type="button" data-revoke="${i}">移出</button></div>`;
    }).join('');
    const form=sheet(esc(t.room.name),sharing+
      (room.status==='online'?'':`<p class="room-note">${labels[room.status] || '正在连接'}${room.status==='offline'?' · '+service():''}</p>`)+
      (queue?'<h3>申请入座</h3>'+queue:'')+(list?'<h3>队员</h3>'+list:''),
      '完成',()=>{},['解散房间',()=>{
        if (confirm('解散后旧链接和角色归属将失效。战役桌面会保留。')) room.end();
      }],'room');
    form.querySelector('.cancel').hidden=true;
    form.querySelectorAll('[data-approve]').forEach(b=>{
      const peer=waiting[b.dataset.approve];
      const select=b.parentElement.querySelector('select');
      if ([...select.options].some(o=>o.value===peer.choice)) select.value=peer.choice;
      select.onchange=()=>{ peer.choice=select.value; };
    });
    form.querySelector('.cancel').insertAdjacentHTML('beforebegin',btn('room-backup','备份房间','备份房间','room-backup'));
    form.onclick=async e=>{
      const b=e.target.closest('button');
      if (!b) return;
      try {
        if (b.dataset.do==='room-backup' && confirm('备份含完整战役、卡库、主持凭据与座位。请私下保存，不要发给玩家。')) backup(true);
        if (b.dataset.do==='copy-room') {
          const input=form.querySelector('[readonly]');
          input.select();
          if (navigator.clipboard) await navigator.clipboard.writeText(link);
          else if (!document.execCommand('copy')) throw Error('请手动复制已选中的链接');
          b.textContent='已复制';
        }
        if (b.hasAttribute('data-approve')) room.admit(waiting[b.dataset.approve],b.parentElement.querySelector('select').value);
        if (b.hasAttribute('data-revoke')) {
          const m=members[b.dataset.revoke];
          if (confirm('移出「'+m.name+'」并解除角色归属？')) room.remove(m);
        }
      } catch (error) { form.querySelector('.message').textContent=error.message; }
    };
  }
  function join() {
    const applying=['identify','removed'].includes(room.status);
    const mine=room.own();
    const bound=room.user?.link && room.user.link.binding===room.binding;
    const live=room.status==='online';
    const studio=btn('characters','打开车卡器',glyph('dossier')+' 打开车卡器','room-studio','hidden');
    const content=applying?nameInput(room.user?.name || '','你的称呼')+
      '<div class="bring-sheet" hidden>'+check('bring','使用当前车卡并同步资源',false)+studio+'</div>':
      `<div class="room-presence"><i class="seat-dot ${live?'lit':''}"></i>
        <b>${esc(mine?.name || room.user?.application?.name || '联机房间')}</b>
        <span>${live?(mine?'已入座':'候补'):labels[room.status] || '正在连接'}</span></div>`+
      (live && mine?`<div class="room-bond" hidden>${bound?esc(room.user.link.name):'本机车卡'}
        ${btn('bind','同步当前车卡',bound?'重新关联':'关联当前车卡')}
        ${bound?btn('unbind','取消关联','解除'):''}</div>`:'')+
      (!live && room.mine?'<p class="room-note">上次同步的桌面只读，重连后自动更新。</p>':'')+
      (room.status==='offline'?'<p class="room-note">'+service()+'</p>':'');
    const form=sheet(esc(room.name || (applying?'加入战役':'联机房间')),content,applying?'申请入座':'完成',(_,v)=>{
      if (!applying) return;
      const submit=form.querySelector('[type=submit]');
      submit.disabled=true;
      room.apply(v.name.trim(),!!v.bring).catch(error=>{
        submit.disabled=false;
        form.querySelector('.message').textContent=error.message;
      });
      return false;
    },null,'room');
    if (!applying) form.querySelector('.cancel').hidden=true;
    const reveal=()=>{
      if (characterButton.hidden) return;
      for (const el of form.querySelectorAll('.room-bond,.bring-sheet,.room-studio')) el.hidden=false;
    };
    reveal();
    const open=form.querySelector('.room-studio');
    if (open) open.onclick=openStudio;
    const bind=form.querySelector('[data-do=bind]');
    if (bind) bind.onclick=()=>room.bind().catch(error=>form.querySelector('.message').textContent=error.message);
    const unbind=form.querySelector('[data-do=unbind]');
    if (unbind) unbind.onclick=room.unbind;
    if (applying) form.elements.name.focus();
  }
  room.update=()=>{
    const guest=room.guest, t=table(), activeRoom=guest || !!t?.room;
    const waiting=pending().length;
    const live=room.status==='online';
    const label=guest ? (live ? room.own()?'已入座':'候补' : room.mine?'只读':labels[room.status]) :
      waiting?waiting+' 人待入座':live && t?.room?t.room.members.filter(online).length+' 人在线':labels[room.status];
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
    gear.classList.toggle('room-alert',!!waiting);
    button.hidden=!activeRoom;
    button.classList.toggle('connected',live);
    button.classList.toggle('attention',!!waiting);
    button.innerHTML=mark+'<b>'+esc(label)+'</b>';
    button.title='联机房间 · '+label;
    menu.innerHTML=mark+'联机房间'+(activeRoom?'<small>'+esc(label)+'</small>':'');
    const was=last;
    last=room.status;
    if (guest && live && was!=='online' && active()) modal.close();
    else if (active() || guest && !room.mine && room.status!==was && !modal.open) show();
  };
  return show;
}

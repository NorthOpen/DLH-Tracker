function hostCardPreview(c,esc) {
  const enemy = HostCards.kind(c) === 'enemy';
  const inline = text => esc(text).replace(/\*\*([^*\n]+)\*\*/g,(_,s)=>s.length<=12?
    '<mark class="short">'+s+'</mark>':'<mark>'+s+'</mark>').replace(/\n/g,'<br>');
  const line = (title,text) => text ? `<p><b>${title}</b>${inline(text)}</p>` : '';
  const paint = (key,fallback) => HostCards.color(c[key]) ? c[key] : fallback;
  const paper = body => `<article class="host-paper${enemy?'':' scene-paper'}" style="--deco:${paint('decoratorColor',enemy?'#8a1c1c':'#1c538a')};--highlight:${paint('highlightBgColor','#852020')};--highlight-text:${paint('highlightTextColor','#ffffff')}">
    ${body}<div class="paper-end">${glyph('star')}</div></article>`;
  if (!enemy) return paper(HostScene.preview(c,esc,inline));
  const bonus = Number(c.attackBonus) > 0 ? '+'+Number(c.attackBonus) : c.attackBonus || '0';
  const meter = (label,value) => `<div><small>${label}</small><strong>${esc(value ?? '—')}</strong></div>`;
  const settings = c.imageSettings || {};
  const bound = k=>Campaign.clamp(Number(settings[k]) || 150,40,300);
  const transform = /^(?:(?:translate[XY]?|scale|rotate)\([-+0-9.,% pxdeg]+\)\s*)+$/.test(c.imageTransform) ? c.imageTransform : 'none';
  const portrait = HostCards.image(c.imageSrc) ?
    `<div class="host-portrait" style="width:${bound('width')/6}cqi;aspect-ratio:${bound('width')}/${bound('height')};border-radius:${settings.shape === 'circle' ? '50%' : 0};border-width:${settings.hideBorder ? 0 : 2}px">
      <img alt="" src="${c.imageSrc}" style="transform:${esc(transform)}"></div>` : '';
  const features = list => (list || []).map(t=>{
    const prefix = t.desc.match(/^(被动|动作|行动|反应)[：:]\s*/);
    return `<div class="host-feature"><p><b>${esc(t.name || '未命名特性')}</b>${prefix ? `<em>${prefix[1]}</em>` : ''}${inline(t.desc.slice(prefix?.[0].length || 0))}</p>
      ${t.flavor ? `<aside>${inline(t.flavor)}</aside>` : ''}</div>`;
  }).join('');
  const weapon = [c.weaponName,c.weaponRange,c.damageDice,c.damageType].filter(Boolean).map(esc).join(' · ');
  return paper(`<div class="paper-title">
      <div class="paper-type">${glyph('skull')}敌人<i></i>${esc(c.source)}</div>
      <h3>${esc(c.name || '未命名敌人')}</h3>
      <div class="paper-rank"><b>位阶 ${esc(c.rank)}</b>${esc(c.type)}</div>
    </div>
    <div class="paper-intro">${portrait}
      ${c.description ? `<p class="flavour">${inline(c.description)}</p>` : ''}
      ${line('动机与战术',c.motivation)}
    </div>
    <div class="paper-numbers">${meter('难度',c.difficulty)}
      ${meter('伤害阈值',c.threshold)+meter('生命',c.health)+meter('压力',c.stress)}
    </div>
    <div class="paper-attack">${glyph('swords')}<b>普通攻击</b><strong>${esc(bonus)}</strong><span>${weapon}</span></div>
    ${line('经历',c.experiences?.join('、'))}
    ${c.traits?.length ? '<h4>特性</h4>'+features(c.traits) : ''}
    ${c.specialTraits?.length ? '<h4>特殊特性</h4>'+features(c.specialTraits) : ''}
    `);
}

function openHostPage({modal,form,title,table,saveCards,esc,convert,start,hasDraft,isBusy,stage,firstEnvironment,showTeam}) {
  const {labels,types,kind,validate} = HostCards;
  const UNSAVED = null;
  let key = 'enemy', section = 'profile', selection, draft, modified, target, pending = false;
  const inLibrary = ()=>selection!==UNSAVED;
  const root = document.createElement('div');
  root.className = 'host-page';
  const find = selector => root.querySelector(selector);
  const btn = (act,html,tip,attr='') =>
    `<button type="button" data-host="${act}" title="${esc(tip)}" aria-label="${esc(tip)}" ${attr}>${html}</button>`;
  const stamp = name => `<i class="stamp ${name}" aria-hidden="true"></i>`;
  const field = (k,label,span=1,options={}) => {
    const value = esc(draft[k] ?? '');
    const attrs = `data-field="${k}" aria-label="${label}"`;
    const list = options.list ? `list="options-${k}"` : '';
    const optionsHtml = values => values.map(v=>`<option value="${esc(v)}" ${String(draft[k])===v?'selected':''}>${esc(v)}</option>`).join('');
    let input;
    if (options.area) input = `<textarea rows="${options.area}" ${attrs}>${value}</textarea>`;
    else if (options.select) input = `<select ${attrs}>${optionsHtml(options.select)}</select>`;
    else input = `<input type="${options.color?'color':'text'}" ${attrs} ${list} value="${value}" autocomplete="off" ${options.num ? 'inputmode="numeric"' : ''} ${k==='name'?'maxlength="36"':''}>
      ${options.list ? `<datalist id="options-${k}">${optionsHtml(options.list)}</datalist>` : ''}`;
    return `<label style="grid-column:span ${span}">${label}${input}</label>`;
  };
  const template = k => `<button type="button" class="host-kind" data-kind-key="${k}">${glyph(k === 'enemy' ? 'skull' : 'globe-americas-fill')}${labels[k]}<strong></strong></button>`;
  const nav = [['library','cards','卡库'],['preview','eye','卡面'],['editor','edit','编辑'],['lineup','people-fill','阵容']];
  const actions = btn('lineup',glyph('people-fill')+'出场阵容','管理玩家、敌人和环境','class="to-lineup"');
  root.innerHTML = `<div class="host-world" aria-hidden="true"><img alt="">${occultSeal()}</div>
    <aside class="host-shelf">
      <div class="host-brand">${btn('back','<img alt="">','返回桌面')}<div></div></div>
      <div class="host-kinds">${template('enemy')+template('environment')}</div>
      <div class="catalog">
        <div class="catalog-search">${glyph('search')}<input type="search" placeholder="搜索卡名或特性" aria-label="搜索卡名或特性"></div>
        <div class="catalog-filters"><select aria-label="筛选位阶"><option value="">全部位阶</option>${[1,2,3,4].map(i=>`<option value="${i}">位阶 ${i}</option>`).join('')}</select>
          <select aria-label="筛选类型"></select></div>
        <div class="catalog-cards"></div>
        <div class="catalog-tools">
          ${btn('new',glyph('plus')+'新建','新建空白卡')}
          ${btn('import',glyph('up')+'导入 JSON','导入敌人或环境 JSON')}
          <input type="file" accept=".json,application/json" hidden>
        </div>
      </div>
      ${actions}
      <div class="host-themes">${['隐王','源母'].map((s,i)=>btn(i?'archmother':'hiddenking',s,'切换至'+s)).join('')}</div>
      ${btn('back',stamp('return')+'返回桌面','返回桌面','class="host-exit"')}
    </aside>
    <section class="host-stage">
      <div class="host-scroll"><div class="card-proof"></div></div>
      <div class="host-send">
        <div class="host-quantity">${btn('less',glyph('minus'),'减少出场数量')}<input type="number" value="1" min="1" max="32" aria-label="出场数量">${btn('more',glyph('plus'),'增加出场数量')}</div>
        ${btn('stage','','加入阵容','class="host-gold"')}
      </div>
    </section>
    <section class="host-editor">
      <div class="edit-heading"><h3></h3><span></span></div>
      <div class="edit-tabs">${[['profile','资料'],['features','特性'],['art','外观']].map(([id,label])=>btn(id,label,label)).join('')}</div>
      <div class="host-fields"></div>
      <div class="file-actions">
        ${btn('save','','保存到卡库','class="host-gold"')}
        ${btn('copy',stamp('duplicate'),'另存为副本')}
        ${btn('export',glyph('down'),'导出 JSON')}
        ${btn('remove',stamp('trash'),'删除卡片')}
      </div>
    </section>
    <div class="host-notice" role="status" hidden></div>
    <div class="host-mobile">${nav.map(([id,icon,label])=>btn(id,glyph(icon)+label,label)).join('')}</div>`;
  modal.append(root);
  root.append(form);
  find('.host-brand div').append(title);
  find('.host-brand img').src = window.__DL_ASSETS__.dlh_mark;
  find('.host-world img').src = window.__DESK_ART__.background;
  document.title = '主持人 · 异锁之心';
  if (!location.hash) history.replaceState(history.state,'','#host');
  const at = act=>find(`[data-host="${act}"]`);
  const fields = find('.host-fields');
  const proof = find('.card-proof');
  const notice = find('.host-notice');
  const picker = find('.catalog-tools input');
  const quantity = find('.host-quantity input');
  const search = find('.catalog-search input');
  const [rank,type] = root.querySelectorAll('.catalog-filters select');
  const small = matchMedia('(max-width:920px)');
  let timer;
  function tell(text,error=false) {
    clearTimeout(timer);
    notice.hidden = !text;
    notice.classList.toggle('error',error);
    notice.textContent = text;
    timer = setTimeout(()=>notice.hidden=true,error?5000:2500);
  }
  function canLeave() {
    return !pending && (!modified || confirm('当前卡片尚未保存，放弃修改？'));
  }
  function close() {
    if (canLeave() && (!hasDraft() || confirm('出场阵容尚未应用，放弃这次调整？'))) modal.close();
  }
  const cancel = event=>{
    if (isBusy() || pending) { event.preventDefault(); return; }
    if (!form.hidden && !modified) return;
    event.preventDefault();
    close();
  };
  modal.addEventListener('cancel',cancel);
  modal.addEventListener('close',()=>{
    clearTimeout(timer);
    modal.removeEventListener('cancel',cancel);
    if (document.title === '主持人 · 异锁之心') document.title = '异锁之心 · Deadlock Heart';
    if (location.hash === '#host') history.replaceState(history.state,'',location.href.split('#')[0]);
    root.remove();
  },{once:true});

  function view(name) {
    if (root.dataset.pane !== name) notice.hidden = true;
    root.dataset.pane = name;
    form.hidden = name !== 'lineup';
    for (const b of root.querySelectorAll('.host-mobile button')) b.setAttribute('aria-pressed',b.dataset.host === name);
    if (name === 'lineup') {
      find('.dialog-body').scrollTop = 0;
    }
  }
  function catalog(reset=false) {
    const cards = table.hostCards.map((entry,index)=>({...entry,index})).filter(e=>kind(e.card)===key);
    if (reset) {
      search.value = rank.value = '';
      const options = [...new Set(cards.map(e=>e.card.type))];
      type.innerHTML = '<option value="">全部类型</option>'+options.map(v=>`<option>${esc(v)}</option>`).join('');
    }
    for (const b of root.querySelectorAll('[data-kind-key]')) {
      b.setAttribute('aria-pressed',b.dataset.kindKey === key);
      const category = b.dataset.kindKey;
      b.querySelector('strong').textContent = table.hostCards.filter(e=>kind(e.card)===category).length;
    }
    const q = search.value.toLowerCase().trim();
    const match = c => (!rank.value || rank.value === String(c.rank)) && (!type.value || type.value === c.type) &&
      [c.name,c.nameEn,c.type,c.source,c.description,c.weaponName,c.tendencies,c.enemies,...(c.traits||[]).flatMap(t=>[t.name,t.desc,t.qs]),...(c.specialTraits||[]).map(t=>t.name)].join(' ').toLowerCase().includes(q);
    const item = (c,index) => btn('pick',`<strong>${['','I','II','III','IV'][+c.rank]}</strong>
      <span><b>${esc(c.name)}</b><small>${esc(c.type)}</small></span>`,c.name,
      `data-card="${index}" aria-pressed="${index === selection}"`);
    const results = cards.filter(e=>match(e.card));
    find('.catalog-cards').innerHTML = results.length ? results.map(e=>item(e.card,e.index)).join('') :
      `<p>${cards.length?'未找到卡片':'暂无'+labels[key]}</p>`;
  }

  function refresh() {
    const closed = [...proof.querySelectorAll('details:not([open])')].map(n=>n.dataset.trait);
    proof.innerHTML = hostCardPreview(draft,esc);
    for (const el of proof.querySelectorAll('details')) if (closed.includes(el.dataset.trait)) el.open = false;
    status();
  }
  function status() {
    find('.edit-heading h3').textContent = target != null ? '出场'+labels[key] : labels[key]+'编辑';
    find('.edit-heading span').textContent = modified ? '未保存' : inLibrary() ? '已入库' : '';
    at('save').textContent = inLibrary() ? '保存修改' : '保存入库';
    at('remove').hidden = at('copy').hidden = !inLibrary();
    at('stage').innerHTML = glyph(key==='enemy'?'swords':'globe-americas-fill') +
      (target != null ? '更新出场卡' : key==='enemy'?'加入阵容':'加入场景');
    at('stage').setAttribute('aria-label',at('stage').title=at('stage').textContent);
    at('save').setAttribute('aria-label',at('save').title=at('save').textContent);
    find('.host-quantity').hidden = key!=='enemy' || target!=null;
    at('less').disabled = +quantity.value<=1;
    at('more').disabled = +quantity.value>=32;
    at('stage').disabled = at('save').disabled = at('export').disabled = pending || !draft.name.trim();
  }
  function load(card,index,liveIndex,mode='preview') {
    const next = kind(card);
    const reset = key!==next || !type.options.length;
    key = next;
    selection = index;
    target = liveIndex;
    draft = HostCards.forEdit(card);
    proof.replaceChildren();
    section = 'profile';
    modified = false;
    quantity.value = 1;
    fields.scrollTop = find('.host-scroll').scrollTop = 0;
    catalog(reset);
    editor();
    refresh();
    view(mode);
  }
  function firstCard(category) {
    const i = table.hostCards.findIndex(e=>kind(e.card)===category);
    if (i<0) load(HostCards.blank(category),UNSAVED);
    else load(table.hostCards[i].card,i);
  }
  function open(next) {
    if (isBusy() || pending) return;
    if (key===next && draft && target==null) return view('preview');
    if (!canLeave()) return;
    firstCard(next);
  }
  function edit(card,index) {
    if (canLeave()) load(card,UNSAVED,index,'editor');
  }
  const plus = (k,label)=>btn('append',glyph('plus')+label,label,`data-array="${k}"`);
  function repeat(k,label) {
    const entries = draft[k] || [];
    const feature = ['traits','specialTraits'].includes(k);
    const scene = key==='environment';
    const lines = entries.map((t,i)=>{
      const attrs = `data-array="${k}" data-row="${i}"`;
      const name = feature ? t.name : t;
      const tag = !scene && feature ? t.desc.match(/^(被动|反应|动作|行动)[：:]\s*/) : null;
      const category = scene ? t.type : tag?.[1];
      const kinds = [...new Set(['','被动','动作','反应',category || ''])];
      const note = scene ? '特性提问' : '风味文字';
      return `<div class="edit-entry" ${attrs}>
        <div>
          <input type="text" aria-label="${label}${i+1}" data-sub="name" autocomplete="off" placeholder="${feature?'特性名称':'经历与加值'}" value="${esc(name)}">
          ${btn('up',glyph('earlier'),'上移'+label,i ? '' : 'disabled')}
          ${btn('down',glyph('later'),'下移'+label,i+1===entries.length?'disabled':'')}
          ${btn('delete',glyph('close'),'移除'+label)}
        </div>
        ${feature ? `<div class="trait-controls"><select aria-label="特性类别" data-sub="${scene?'type':'kind'}">
            ${kinds.map(s=>`<option value="${esc(s)}" ${category===s?'selected':''}>${esc(s||'自定义')}</option>`).join('')}
          </select>${scene?`<label><input type="checkbox" data-sub="fear" ${t.fear?'checked':''}>恐惧点</label>
            <input type="number" min="0" max="999" aria-label="恐惧点消耗" data-sub="cost" value="${esc(t.cost)}" ${t.fear?'':'disabled'}>`:''}</div>
          <textarea rows="3" aria-label="特性描述" placeholder="特性描述" data-sub="desc">${esc(t.desc.slice(tag?.[0].length || 0))}</textarea>
          <textarea rows="2" aria-label="${note}" placeholder="${note}" data-sub="${scene?'qs':'flavor'}">${esc(scene?t.qs:t.flavor)}</textarea>` : ''}
      </div>`;
    }).join('');
    return `<div class="repeat-fields"><h4>${label}${plus(k,'添加'+label)}</h4>${lines}</div>`;
  }
  function editor() {
    for (const b of find('.edit-tabs').children) b.setAttribute('aria-pressed',b.dataset.host===section);
    const enemy = key==='enemy';
    const common = field('name','名称',3)+field('rank','位阶',1,{select:['1','2','3','4']})+
      (enemy?'':field('nameEn','英文名',4))+
      field('type','类型',3,{list:types[key]})+field('difficulty','难度',1,{num:true});
    const info = field('description','描述',4,{area:2})+
      (enemy ? field('motivation','动机与战术',4,{area:2}) : field('tendencies','倾向',4,{area:2}));
    if (section==='profile') {
      const combat = field('threshold','伤害阈值',2)+field('health','生命',1,{num:true})+field('stress','压力',1,{num:true})+
        '<h4>普通攻击</h4>'+field('weaponName','名称',3)+field('attackBonus','加值')+
        field('weaponRange','距离',2,{list:['近战','邻近','近距离','远距离','极远距离']})+
        field('damageDice','伤害骰')+field('damageType','伤害类型',1,{list:['物理','魔法','直接']});
      const names = new Set(table.hostCards.map(e=>e.card).filter(c=>kind(c)==='enemy').map(c=>c.name));
      const potential = `<div class="scene-enemies"><label for="enemy-list">潜在敌人</label>
        <select aria-label="从卡库添加敌人" data-suggest ${names.size?'':'hidden'}><option value="">从卡库添加</option>
        ${[...names].map(name=>`<option>${esc(name)}</option>`).join('')}</select>
        <textarea rows="3" id="enemy-list" data-field="enemies">${esc(draft.enemies)}</textarea></div>`;
      fields.innerHTML = common+(enemy?combat+'<h4>叙述</h4>':'')+info+
        (enemy ? '' : potential)+field('source','来源',4);
    } else if (section==='features') {
      fields.innerHTML = (enemy ? repeat('experiences','经历') : '')+repeat('traits','特性')+
        (enemy || draft.specialTraits?.length ? repeat('specialTraits','特殊特性') : '');
    } else {
      const s = draft.imageSettings || {};
      const colors = '<h4>卡面配色</h4>'+field('decoratorColor','装饰色',2,{color:true})+
        field('highlightBgColor','强调底色',1,{color:true})+field('highlightTextColor','强调文字',1,{color:true});
      if (!enemy) {
        const photo = HostScene.photo(s);
        const zoom = Math.round(HostScene.readCrop(s).zoom*100);
        fields.innerHTML = `<div class="scene-tools art-tools">
          <input type="file" accept="image/*" hidden>
          ${photo || btn('upload',glyph('image')+'上传场景照片','上传场景照片','class="scene-upload"')}
          ${photo ? `<div class="scene-move">
            ${btn('upload',glyph('image')+'更换照片','更换照片')}
            ${btn('reset-crop','重置取景','重置取景')}
            ${btn('clear-art',stamp('trash'),'移除配图')}</div>
            <label class="image-zoom">缩放<input type="range" min="100" max="300" value="${zoom}" data-setting="zoom"><output>${zoom}%</output></label>
            <label class="hide-border"><input type="checkbox" data-setting="hideBorder" ${s.hideBorder?'checked':''}>隐藏边框</label>`:''}
          </div>`+colors;
        return;
      }
      fields.innerHTML = colors+
        `<h4>配图</h4>
        <div class="art-tools">${btn('upload',glyph('image')+'上传图片','上传配图')}
          <input type="file" accept="image/*" hidden>
          ${btn('clear-art','移除图片','移除配图',HostCards.image(draft.imageSrc)?'':'disabled')}
        </div>
        <label style="grid-column:span 2">形状<select data-setting="shape"><option value="circle">圆形</option><option value="square" ${s.shape==='square'?'selected':''}>矩形</option></select></label>
        ${['width','height'].map((k,i)=>`<label>${i?'高度':'宽度'}<input type="number" min="40" max="300" value="${esc(s[k]||'150')}" data-setting="${k}"></label>`).join('')}
        <label class="hide-border"><input type="checkbox" data-setting="hideBorder" ${s.hideBorder?'checked':''}>隐藏边框</label>
        <label class="image-zoom">缩放<input type="range" min="100" max="250" value="${100*Number(draft.imageTransform?.match(/scale\(([0-9.]+)\)/)?.[1] || 1)}" data-setting="zoom"></label>`;
    }
  }
  function save(copy) {
    validate(draft);
    const cards = [...table.hostCards];
    const card = structuredClone(draft);
    if (copy || !inLibrary()) {
      if (copy) card.name = card.name.slice(0,33)+' 副本';
      selection = cards.length;
      cards.push({id:crypto.randomUUID(),card});
    } else cards[selection] = {...cards[selection],card};
    const stored = saveCards(cards);
    const liveIndex = target;
    load(card,selection,liveIndex,root.dataset.pane);
    catalog(true);
    find('.catalog-cards [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    tell(stored ? '已保存 · '+card.name : '暂时无法写入本机，请导出 JSON',!stored);
  }
  function remove() {
    if (!inLibrary() || !confirm('删除「'+draft.name+'」？已出场的卡片会保留。')) return;
    const cards = table.hostCards.filter((_,i)=>i!==selection);
    saveCards(cards);
    firstCard(key);
    catalog(true);
    tell('已从卡库移除');
  }
  function exportCard() {
    validate(draft);
    const blob = new Blob([JSON.stringify(draft,null,2)],{type:'application/json'});
    window.__DL__.download(blob,draft.name.replace(/[\\/:*?"<>|]/g,'_')+'.json');
  }
  function replaceArt(src) {
    if (key === 'environment') {
      Object.assign(draft.imageSettings,{src,width:'350',height:'350',transform:''});
      section = 'art';
      fields.scrollTop = find('.host-scroll').scrollTop = 0;
    } else {
      draft.imageSrc = src || 'about:blank';
      draft.imageTransform = '';
    }
    modified = true;
    editor();
  }
  async function chooseFile(file,asCard) {
    if (!file || pending) return;
    pending = true;
    root.classList.add('host-loading');
    refresh();
    try {
      if (asCard) {
        const card = JSON.parse((await file.text()).replace(/^\uFEFF/,''));
        validate(card);
        if (!root.isConnected) return;
        load(card,UNSAVED);
        modified = true;
        tell('已读入 · '+card.name);
      } else {
        const src = await convert(file);
        if (root.isConnected) replaceArt(src);
      }
    } catch (e) { tell(asCard ? (e instanceof SyntaxError ? 'JSON 文件无法解析' : e.message) : '无法读取图片',true); }
    finally { pending = false; root.classList.remove('host-loading'); refresh(); }
  }
  function readSelection(input,asCard) {
    const file = input.files[0];
    input.value = '';
    chooseFile(file,asCard);
  }
  picker.onchange = () => readSelection(picker,true);
  fields.onchange = e=>{ if (e.target.type === 'file') readSelection(e.target,false); };
  const acceptsPhoto = e=>key==='environment' && e.dataTransfer.types.includes('Files') &&
    e.target.closest('.host-stage,.host-editor');
  root.addEventListener('dragover',e=>{ if (acceptsPhoto(e)) e.preventDefault(); });
  root.addEventListener('drop',e=>{
    if (!acceptsPhoto(e)) return;
    e.preventDefault();
    chooseFile(e.dataTransfer.files[0],false);
  });
  root.addEventListener('load',e=>{
    const frame = e.target.closest('.scene-frame');
    if (frame) HostScene.position(frame,HostScene.readCrop(draft.imageSettings));
  },true);
  function cropPhoto(crop) {
    for (const frame of root.querySelectorAll('.scene-frame')) crop = HostScene.position(frame,crop);
    const s = draft.imageSettings;
    const transform = HostScene.writeCrop(crop);
    if (transform === s.transform) return;
    Object.assign(s,{transform,width:'350',height:'350'});
    const slider = find('.scene-tools [data-setting=zoom]');
    if (slider) {
      slider.value = Math.round(crop.zoom*100);
      find('.scene-tools output').value = slider.value+'%';
    }
    modified = true;
    status();
  }
  let drag;
  root.addEventListener('pointerdown',e=>{
    const frame = e.target.closest('.scene-frame');
    if (!frame || e.button!==0 || pending || drag) return;
    frame.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,frame,crop:HostScene.readCrop(draft.imageSettings)};
  });
  root.addEventListener('pointermove',e=>{
    if (drag?.id!==e.pointerId) return;
    const {crop,x,y,frame} = drag;
    const scale = 100/frame.clientWidth;
    cropPhoto({...crop,x:crop.x+(e.clientX-x)*scale,y:crop.y+(e.clientY-y)*scale});
  });
  root.addEventListener('lostpointercapture',e=>{ if (drag?.id===e.pointerId) drag = null; });
  root.addEventListener('keydown',e=>{
    if (!e.target.matches('.scene-frame') || pending) return;
    const move = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
    if (!move) return;
    e.preventDefault();
    const crop = HostScene.readCrop(draft.imageSettings);
    cropPhoto({...crop,x:crop.x+move[0]*2,y:crop.y+move[1]*2});
  });
  fields.addEventListener('focusin',e=>{
    if (key!=='environment' || small.matches) return;
    const row = e.target.closest('[data-row]')?.dataset;
    if (!row) return;
    const detail = proof.querySelector(`[data-trait="${row.array}-${row.row}"]`);
    if (!detail) return;
    detail.open = true;
    detail.scrollIntoView({block:'nearest'});
  });
  fields.oninput = e=>{
    const node = e.target;
    if (node.type==='file') return;
    const {field,setting,sub} = node.dataset;
    if (node.hasAttribute('data-suggest')) {
      if (!node.value) return;
      draft.enemies = [draft.enemies,node.value].filter(Boolean).join('、');
      find('[data-field=enemies]').value = draft.enemies;
      node.value = '';
    } else if (field) draft[field] = node.value;
    else if (setting) {
      draft.imageSettings ??= {};
      if (key==='environment' && setting==='zoom') return cropPhoto({...HostScene.readCrop(draft.imageSettings),zoom:+node.value/100});
      if (setting==='zoom') draft.imageTransform = 'scale('+(+node.value/100)+')';
      else draft.imageSettings[setting] = node.type==='checkbox' ? node.checked : node.value;
      if (key==='environment' && setting==='hideBorder') node.closest('.scene-tools').querySelector('.scene-photo').classList.toggle('borderless',node.checked);
    } else if (sub) {
      const row = node.closest('[data-row]');
      const {array,row:i} = row.dataset;
      const t = draft[array][i];
      if (typeof t === 'string') draft[array][i] = node.value;
      else if (sub==='fear') {
        t.fear = node.checked;
        t.cost = t.fear ? '1' : '0';
        const cost = row.querySelector('[data-sub=cost]');
        cost.disabled = !t.fear;
        cost.value = t.cost;
      } else if (key==='enemy' && (sub==='desc' || sub==='kind')) {
        const category = row.querySelector('select').value;
        t.desc = (category ? category+'：' : '')+row.querySelector('[data-sub=desc]').value;
      } else t[sub] = node.value;
    } else return;
    modified = true;
    refresh();
  };
  function changeList(b,act) {
    const {array,row} = b.closest('[data-array]').dataset;
    const list = draft[array] ??= [];
    const i = +row;
    let focus;
    if (act==='append') {
      focus = list.length;
      list.push(key==='environment' ? {name:'',type:'被动',fear:false,cost:'0',desc:'',qs:''} :
        array==='experiences' ? '' : {name:'',desc:'被动：',flavor:''});
    } else if (act==='delete') list.splice(i,1);
    else {
      focus = i+(act==='up'?-1:1);
      [list[i],list[focus]] = [list[focus],list[i]];
    }
    modified = true;
    editor();
    refresh();
    if (focus!=null) find(`[data-array="${array}"][data-row="${focus}"] input`)?.focus();
  }
  search.oninput = rank.onchange = type.onchange = ()=>catalog();
  quantity.oninput = refresh;
  root.onclick = event=>{
    if (event.target.closest('form') || pending || isBusy()) return;
    const b = event.target.closest('button');
    if (!b || b.disabled) return;
    const action = b.dataset.host;
    if (b.dataset.kindKey) {
      open(b.dataset.kindKey);
      if (small.matches) view('library');
      return;
    }
    try {
      switch (action) {
        case 'lineup':
          if (start==='active') { showTeam(); start = null; }
          if (target != null) {
            if (!canLeave()) return;
            firstCard(key);
          }
          return view('lineup');
        case 'library': case 'editor': case 'preview': return view(action);
        case 'back': return close();
        case 'hiddenking': case 'archmother':
          return document.querySelector(`[data-pick-patron="${action}"]`).click();
        case 'new':
          if (!canLeave()) return;
          load(HostCards.blank(key),UNSAVED,undefined,'editor');
          find('[data-field=name]').focus();
          return;
        case 'pick': {
          const i = +b.dataset.card;
          if (selection===i && target==null && !modified) return view('preview');
          if (canLeave()) load(table.hostCards[i].card,i);
          return;
        }
        case 'features': case 'art': case 'profile':
          section = action;
          fields.scrollTop = 0;
          if (key==='environment' && section!=='features') find('.host-scroll').scrollTop = 0;
          editor();
          return;
        case 'append': case 'up': case 'down': case 'delete': return changeList(b,action);
        case 'upload': return find('.art-tools input').click();
        case 'reset-crop': return cropPhoto({zoom:1,x:0,y:0});
        case 'clear-art': replaceArt('');refresh();return;
        case 'import': if (canLeave()) picker.click(); return;
        case 'export': return exportCard();
        case 'copy': case 'save': return save(action==='copy');
        case 'remove': return remove();
        case 'more': case 'less':
          if (action==='more') quantity.stepUp(); else quantity.stepDown();
          refresh();
          return;
        case 'stage': {
          validate(draft);
          if (!find('.host-quantity').hidden && !quantity.reportValidity()) return;
          const placed = stage(draft,+quantity.value,target);
          if (modified || target!=null) selection = UNSAVED;
          modified = false;
          target = undefined;
          refresh();
          catalog();
          view('lineup');
          placed?.scrollIntoView({block:'nearest'});
          return;
        }
      }
    } catch (error) { tell(error.message,true); }
  };
  root.addEventListener('keydown',e=>{
    if (e.isComposing || !form.hidden) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='s') {
      e.preventDefault();
      at('save').click();
    }
  });
  if (start==='active' && firstEnvironment()) load(firstEnvironment(),UNSAVED,0);
  else firstCard(table.hostCards.length ? kind(table.hostCards[0].card) : 'enemy');
  at('back').focus({preventScroll:true});
  return {open,edit,canLeave};
}

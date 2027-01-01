  // 官方卡只读。只有复制时才创建个人卡的 ID 和存档。
  const officialPacks = [
    {
      mode:'dlh', name:'异锁领域卡', cards:window.__DOMAIN_CARDS__, hint:'搜索卡名、类别或效果',
      group:c=>tierLabel(c.dlhTier),
      search:c=>[c.dlhEn,PRESET_BY_KEY[c.iconSrc]?.n,THEMES[c.theme].cn,c.dlhKind,...c.dlhEffects,c.dlhBody]
    },
    {
      mode:'gun', name:'枪械卡', cards:GUNS.map(c=>({...c,fullBleed:true})), hint:'搜索卡名、型号或标签',
      group:c=>c.gunGroup, search:c=>[c.gunModel,c.gunTags]
    }
  ];

  async function showLegends() {
    const fan = $('.legend-fan');
    if (fan.childElementCount) return;
    const domains = officialPacks[0].cards;
    const legends = ['weapon','spirit','vitality'].map(theme =>
      domains.find(c => c.dlhTier === 5 && c.theme === theme)).filter(Boolean);
    await ensureImagesFor(legends);
    if (fan.childElementCount || store.active >= 0 || $('#app').hidden) return;

    // 共用一张原尺寸画布，只保留空卡库所需的三张缩略图。
    const buffer = document.createElement('canvas'), ctx = buffer.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    for (const card of legends) {
      const button = document.createElement('button');
      button.className = 'legend-card';
      button.dataset.legend = domains.indexOf(card);
      button.setAttribute('aria-label','查看传奇卡「' + card.title + '」');
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-controls','officialPacks');
      button.innerHTML = '<span class="card-pose"><span class="card-turn"><canvas aria-hidden="true"></canvas></span></span>';
      button.querySelector('.card-turn').style.setProperty('--legend-paper','url(' + IMG[THEMES[card.theme].backer] + ')');
      const thumb = button.querySelector('canvas');
      thumb.width = CARD_W / 2;
      thumb.height = CARD_H / 2;
      paintCard(ctx,{...card,fullBleed:true,transparentPreview:true});
      const target = thumb.getContext('2d');
      target.imageSmoothingQuality = 'high';
      target.drawImage(buffer,0,0,thumb.width,thumb.height);
      button.onpointermove = e => {
        if (motion.matches && e.pointerType !== 'touch') followCard(button,e);
      };
      button.onpointerleave = () => poseCard(button,0,0);
      fan.append(button);
    }
    buffer.width = 0;
  }

  function bindOfficialPacks() {
    const dialog = $('#officialPacks'), select = $('#packSelect'), list = $('#packList');
    const preview = $('#packCard'), search = $('#packSearch'), credit = $('#packCredit');
    const copy = $('#packCopy'), save = $('#packExport');
    let pack = officialPacks[0], current = -1, revision = 0;
    $('#openPacks .pack-count').textContent = officialPacks.reduce((n,p)=>n+p.cards.length,0)+' 张';
    $('.pack-seal').innerHTML = occultSeal();
    select.innerHTML = officialPacks.map(p=>
      `<button data-pack="${p.mode}">${p.name} <span>${p.cards.length}</span></button>`
    ).join('');

    function showCredit(card) {
      const photo = gunPhotos[card.gunArt];
      credit.open = false;
      credit.hidden = !photo;
      credit.querySelector('div').innerHTML = photo ?
        `<a href="${esc(photo.page)}" target="_blank" rel="noopener noreferrer">${esc(photo.originalTitle)}</a>
          · ${esc(photo.author)} · <a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.license)}</a>
          <br>照片经抠图、边缘压暗、裁切、旋转和缩放，沿用原许可。${photo.flip?'卡面水平翻转展示。':''}
          ${photo.note?'<br>'+esc(photo.note):''}` : '';
    }

    async function display(i) {
      const seq = ++revision;
      current = i;
      const card = pack.cards[i];
      for (const b of list.querySelectorAll('[data-card]')) b.setAttribute('aria-pressed',+b.dataset.card === i);
      save.disabled = true;
      copy.disabled = !card;
      preview.hidden = credit.hidden = !card;
      preview.parentElement.classList.remove('enlarged');
      if (!card) return;
      dialog.style.setProperty('--pack-hue',THEMES[card.theme].accent);
      showCredit(card);
      const sample = normalizeDLH({...defaultState(),...structuredClone(card)});
      await ensureImagesFor([sample]);
      if (seq !== revision || !dialog.open) return;
      paintCard(preview.getContext('2d'),sample);
      preview.setAttribute('aria-label',card.title);
      save.disabled = false;
    }

    function populate(index = -1) {
      const query = search.value.trim().toLowerCase();
      dialog.dataset.mode = pack.mode;
      search.placeholder = pack.hint;
      for (const b of select.children) b.setAttribute('aria-pressed',b.dataset.pack === pack.mode);
      let previous, first = -1;
      list.innerHTML = pack.cards.map((card,i) => {
        const group = pack.group(card);
        if (![card.title,group,...pack.search(card)].join(' ').toLowerCase().includes(query)) return '';
        if (first < 0) first = i;
        const domain = card.mode === 'dlh';
        const header = previous === group ? '' : `<h3 style="color:${domain?tierColor(card.dlhTier):'var(--gold)'}">${esc(group)}</h3>`;
        previous = group;
        const key = cardImage(card);
        const thumb = key ? `<img class="${gunPhotos[key]?.flip?'facing-left':''}" src="${IMG[key]}" alt="">` : glyph('cards');
        return header+`<button data-card="${i}">
          <span class="pack-thumb" style="--thumb:${THEMES[card.theme].bg}">${thumb}</span>
          <span>${esc(card.title)}</span>
          ${domain?`<span class="pack-kind">${esc(card.dlhKind)}</span>`:''}</button>`;
      }).join('') || '<p class="no-card">没有匹配的卡片</p>';
      list.scrollTop = 0;
      display(index < 0 ? first : index);
      if (index >= 0) list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    }

    function copyToLibrary(cards) {
      const next = store.cards.length;
      try {
        const copies = cards.map(card=>makeCard(structuredClone(card)));
        mergeLibrary({cards:copies},{refresh:false});
      } catch (error) {
        dialog.close();
        toast(error.message);
        return;
      }
      dialog.close();
      libFilter = 'all';
      $('#libSearch').value = '';
      editing = 'face';
      editorView('edit');
      openCard(next);
      toast('已复制 '+cards.length+' 张到卡片库');
    }

    function openPack(index = -1) {
      if (index >= 0) pack = officialPacks[0];
      search.value = '';
      dialog.showModal();
      populate(index);
      $('#packClose').focus();
    }
    $('#openPacks').onclick = () => openPack();
    $('.legend-fan').onclick = e => {
      const button = e.target.closest('[data-legend]');
      if (button) openPack(+button.dataset.legend);
    };
    $('#packClose').onclick = () => dialog.close();
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
    select.onclick = e => {
      const b = e.target.closest('[data-pack]');
      if (!b || b.dataset.pack === pack.mode) return;
      pack = officialPacks.find(p=>p.mode === b.dataset.pack);
      search.value = '';
      populate();
    };
    search.oninput = () => populate();
    list.onclick = e => {
      const b = e.target.closest('[data-card]');
      if (b) display(+b.dataset.card);
    };
    preview.onclick = () => preview.parentElement.classList.toggle('enlarged');
    copy.onclick = () => copyToLibrary([pack.cards[current]]);
    $('#packAll').onclick = () => {
      if (confirm('复制「'+pack.name+'」全部 '+pack.cards.length+' 张到个人卡片库？')) copyToLibrary(pack.cards);
    };
    save.onclick = () => {
      const name = pack.cards[current].title;
      preview.toBlob(blob => download(blob,name+'.png'),'image/png');
    };
  }

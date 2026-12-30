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

  function bindOfficialPacks() {
    const dialog = $('#officialPacks'), select = $('#packSelect'), list = $('#packList');
    const preview = $('#packCard'), search = $('#packSearch'), credit = $('#packCredit');
    const copy = $('#packCopy'), save = $('#packExport');
    let pack = officialPacks[0], current = -1, revision = 0;
    $('#openPacks .pack-count').textContent = officialPacks.reduce((n,p)=>n+p.cards.length,0)+' 张  ›';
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

    function populate() {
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
      display(first);
    }

    function copyToLibrary(cards) {
      const next = store.cards.length;
      try {
        const copies = cards.map(card=>makeCard(structuredClone(card)));
        mergeLibrary({cards:copies});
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

    $('#openPacks').onclick = () => {
      search.value = '';
      dialog.showModal();
      populate();
      $('#packClose').focus();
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
    search.oninput = populate;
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

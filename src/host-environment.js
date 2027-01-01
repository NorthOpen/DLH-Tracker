const HostScene = (() => {
  const clamp = (v,min,max) => Math.max(min,Math.min(v,max));
  const round = n=>Math.round(n*1000)/1000;
  function readCrop(s) {
    const text = s.transform || '';
    const zoom = clamp(Number(text.match(/scale\(\s*([\d.]+)/)?.[1]) || 1,1,3);
    const pair = text.match(/translate(?:3d)?\(\s*([+-]?[\d.]+)(px|%)?\s*,\s*([+-]?[\d.]+)(px|%)?/);
    const axis = (v,unit,dim) => (Number(v)||0)*(unit==='px' ? 100/(Number(dim)||350) : 1);
    return {zoom,x:axis(pair?.[1],pair?.[2],s.width),y:axis(pair?.[3],pair?.[4],s.height)};
  }
  function writeCrop({zoom,x,y}) {
    return zoom===1 && !x && !y ? '' : `translate(${round(x)}%, ${round(y)}%) scale(${zoom})`;
  }
  function position(frame,crop) {
    const img = frame.querySelector('img');
    if (!img.naturalWidth || !img.naturalHeight) return crop;
    const ratio = img.naturalWidth/img.naturalHeight;
    const w = Math.max(ratio,1), h = Math.max(1/ratio,1);
    const limit = size => (size*crop.zoom - 1)*50;
    const x = clamp(crop.x,-limit(w),limit(w)), y = clamp(crop.y,-limit(h),limit(h));
    img.style.width = w*100+'%';
    img.style.height = h*100+'%';
    frame.firstElementChild.style.transform = writeCrop({zoom:crop.zoom,x,y});
    return {zoom:crop.zoom,x,y};
  }
  function photo(s) {
    if (!HostCards.image(s.src)) return '';
    return `<div class="scene-photo${s.hideBorder?' borderless':''}"><div class="scene-frame" tabindex="0"
      aria-label="场景照片，拖动或用方向键调整取景" title="拖动调整取景">
      <div><img alt="场景照片" draggable="false" src="${s.src}"></div></div></div>`;
  }
  function preview(c,esc,inline) {
    const label = (name,text) => text ? `<div><b>${name}</b><span>${inline(text)}</span></div>` : '';
    const description = text => text.split(/\r?\n/).map(line=>{
      const roll = line.match(/^(关键成功|希望成功|恐惧成功|任意失败|希望失败|恐惧失败)[：:]\s*(.*)/);
      return roll ? `<div class="scene-roll"><b>${roll[1]}</b><span>${inline(roll[2])}</span></div>` : `<p>${inline(line)}</p>`;
    }).join('');
    const features = (title,key) => !c[key]?.length ? '' : `<h4>${title}</h4>`+c[key].map((t,i)=>{
      const name = (t.name || '未命名特性').match(/^(.+?[\u3400-\u9fff])\s+([A-Za-z].*)$/);
      const qs = t.qs?.trim().replace(/^\*(?!\*)([\s\S]*?)(?<!\*)\*$/,'$1');
      return `<details class="scene-feature" data-trait="${key}-${i}" open>
        <summary><span><b>${esc(name?.[1] || t.name || '未命名特性')}</b>${name?`<small lang="en">${esc(name[2])}</small>`:''}</span>
          ${t.fear?`<strong class="scene-fear">${esc(t.cost)} 恐惧</strong>`:''}
          ${t.type?`<em>${esc(t.type)}</em>`:''}${glyph('later')}</summary>
        ${description(t.desc)}
        ${qs ? `<aside>${inline(qs)}</aside>` : ''}
      </details>`;
    }).join('');
    const picture = photo(c.imageSettings);
    return `<div class="paper-title">
        <div class="paper-type">${glyph('globe-americas-fill')}环境<i></i>${esc(c.source)}</div>
        <div class="scene-mast${picture?' illustrated':''}">
          <div class="scene-heading">
            <h3>${esc(c.name || '未命名环境')}</h3>
            ${c.nameEn ? `<div lang="en" class="scene-english">${esc(c.nameEn)}</div>` : ''}
            <div class="paper-rank"><b>位阶 ${esc(c.rank)}</b>${esc(c.type)}
              <span class="scene-rating">难度 <strong>${esc(c.difficulty)}</strong></span>
            </div>
          </div>
          ${picture}
          ${c.description ? `<p class="flavour">${inline(c.description)}</p>` : ''}
        </div>
      </div>
      ${c.tendencies || c.enemies ? `<div class="scene-facts">${label('环境倾向',c.tendencies)}${label('潜在敌人',c.enemies)}</div>` : ''}
      ${features('特性','traits')}${features('特殊特性','specialTraits')}`;
  }
  return {preview,photo,position,readCrop,writeCrop};
})();

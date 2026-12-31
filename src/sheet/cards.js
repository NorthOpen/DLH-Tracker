// 供桌面与嵌入式车卡器共用的官方卡包。只交换目录和渲染结果，不把图片写入存档。
window.DeskCards = (() => {
  const workshop = window.__DL__;
  const unpictured = new Map([
    ['Ithaca 37 “Stakeout” 12号口径', 'ithaca'],
    ['Sawed-off Double Barrel', 'lupara'],
    ['Fairfax “Soul-Breaker”', 'soul_breaker'],
    ['Consecrated Crossbow Arrow', 'salem'],
    ['Webley-Fosbery Auto-Revolver .455', 'webley']
  ]);
  const guns = workshop.guns.map(card => workshop.readCard({...card,
    id: card.gunArt || 'gun_' + unpictured.get(card.gunModel)
  }));
  const domains = window.__DOMAIN_CARDS__.map(card =>
    workshop.readCard({...card,id:'dlht_' + card.iconSrc}));
  const byId = new Map([...guns,...domains].map(c => [c.id,c]));

  function weapon(card) {
    return {
      name:card.title, trait:card.gunGrip + '/' + card.gunRange,
      damage:card.gunAttr + ': ' + card.gunDamage + ' 生命点',
      feature:card.gunTags, modifierContributions:[]
    };
  }
  const catalog = {
    guns:guns.map(c => ({id:c.id, title:c.title, group:c.gunGroup, model:c.gunModel, slot:weapon(c)})),
    domains:domains.map(c => ({
      id:c.id, title:c.title, tier:c.dlhTier, rank:workshop.tierLabel(c.dlhTier),
      kind:c.dlhKind, description:c.dlhBody, effects:c.dlhEffects.join(' · ')
    }))
  };

  // 串行复用工坊的高分辨率画布，避免展开整组卡牌时同时分配数十张大图。
  const surface = document.createElement('canvas'), thumb = document.createElement('canvas');
  let queue = Promise.resolve();
  async function paint(card, full) {
    await workshop.preview(surface, card);
    if (!full) {
      const scale = card.mode === 'gun' ? 0.4 : 0.48;
      thumb.width = surface.width * scale;
      thumb.height = surface.height * scale;
      const ctx = thumb.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(surface,0,0,thumb.width,thumb.height);
    }
    return new Promise((resolve,reject) => (full ? surface : thumb).toBlob(blob => {
      if (blob) resolve(blob);
      else reject(Error('卡面渲染失败'));
    }, full ? 'image/png' : 'image/webp', 0.95));
  }
  window.addEventListener('message', async event => {
    const message = event.data;
    if (message?.type !== 'dlht:cards' || !event.ports[0]) return;
    const frame = document.querySelector('#characterStudio iframe');
    if (!frame || event.source !== frame.contentWindow) return;
    if (location.protocol === 'file:' ? !['null','file://'].includes(event.origin) : event.origin !== location.origin) return;
    const port = event.ports[0];
    try {
      if (message.id === undefined) return port.postMessage({catalog});
      if (message.id === 'gun_back') {
        const back = await fetch(workshop.cardBack(guns[0]));
        return port.postMessage({face:await back.blob()});
      }
      const card = byId.get(message.id);
      if (!card) throw Error('卡片不在当前官方卡包中');
      const request = queue.then(() => paint(card, message.full === true));
      queue = request.catch(() => {});
      port.postMessage({face:await request});
    } catch (error) {
      port.postMessage({error:error.message || '读取卡面失败'});
    } finally {
      port.close();
    }
  });
  return {guns, weapon};
})();

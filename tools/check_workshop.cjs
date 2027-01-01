const assert = require('node:assert/strict');
const { run, url } = require('./browser.cjs');

async function verify(browser) {
  const p = await browser.newPage({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  const sizes = [[320,568],[390,844],[640,360],[700,550],[721,1024],[768,1024],[844,390],[1024,768],[1280,720],[1440,900]];
  const fit = async (width,height,selectors) => {
    await p.setViewportSize({width,height});
    const outside = await p.evaluate(selectors => selectors.filter(sel => {
      const el = document.querySelector(sel);
      const r = el.getBoundingClientRect();
      return r.width < 1 || r.height < 1 || r.x < -1 || r.y < -1 ||
        r.right > innerWidth+1 || r.bottom > innerHeight+1;
    }),selectors);
    assert.deepEqual(outside,[],width+'×'+height+' 视口内的控件');
  };
  await p.goto(url,{timeout:60000});
  await p.click('#workshop');
  await p.waitForSelector('.legend-card:nth-child(3) canvas');
  const legends = ['无限弹药','神秘钢琴','炽天使之翼'];
  assert.deepEqual(await p.locator('.legend-card').evaluateAll(buttons => buttons.map(b => {
    const c = b.querySelector('.card-pose .card-turn canvas');
    return c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3] && b.getAttribute('aria-label');
  })), legends.map(name => '查看传奇卡「'+name+'」'));
  assert(await p.locator('.legend-card canvas').evaluateAll(cards => cards.every(c => {
    const turn = c.parentElement, light = getComputedStyle(turn,'::after');
    const edge = c.getContext('2d').getImageData(0,0,c.width,1).data;
    return edge.some((value,i) => i%4 === 3 && value === 0) &&
      getComputedStyle(turn,'::before').content === 'none' &&
      light.maskImage !== 'none' && light.boxShadow === 'none';
  })), '传奇卡纸边外应透明，追光不能露出矩形轮廓');
  for (const [w,h] of sizes) {
    await fit(w,h,['[data-top=desk]','#openPacks','.shelf-new [data-mode=dlh]','.shelf-new [data-mode=gun]','.workshop-import',
      ...legends.map((_,i)=>'.legend-card:nth-child('+(i+1)+') canvas')]);
  }
  for (const i of [0,2,1]) {
    await p.locator('.legend-card').nth(i).click();
    await p.waitForSelector('#packExport:enabled');
    assert.equal(await p.getAttribute('#packCard','aria-label'),legends[i]);
    const current = p.locator('#packList [aria-pressed=true]');
    assert((await current.innerText()).includes(legends[i]));
    assert(await current.evaluate(b => {
      const list = b.parentElement.getBoundingClientRect(), r = b.getBoundingClientRect();
      return r.top >= list.top-1 && r.bottom <= list.bottom+1;
    }));
    assert.equal(await p.evaluate(()=>window.__DL__.store().cards.length),0);
    if (i!==1) await p.click('#packClose');
  }
  for (const [w,h] of sizes) {
    await fit(w,h,['#packSelect','#packClose','#packSearch','#packCard','#packList','#packCopy','#packExport','#packAll']);
    assert(await p.locator('#officialPacks').evaluate(el => el.scrollWidth <= el.clientWidth));
    const list = await p.locator('#packList').boundingBox();
    const all = await p.locator('#packAll').boundingBox();
    assert(all.x >= list.x + list.width || all.y >= list.y + list.height,'卡包列表与整包复制重叠');
  }
  p.once('dialog', d => d.accept());
  await p.click('#packAll');
  await p.waitForSelector('.lib-item');
  assert.equal(await p.locator('.legend-card canvas').count(),0);
  await p.click('[data-top=desk]');
  await p.reload({timeout:60000});
  await p.waitForSelector('#workshop:enabled');
  assert.equal(await p.locator('.lib-item,.pk,.sheet-item').count(),0);
  await p.click('#workshop');
  assert.equal(await p.locator('.pk,.sheet-item').count(),0);
  const first = await p.locator('.lib-item').first().elementHandle();
  await p.fill('[data-bind=title]','工坊验收');
  assert.equal(await p.innerText('.lib-item.on .lib-name'),'工坊验收');
  await p.locator('.lib-item').nth(1).click();
  assert(await first.evaluate(el => el.isConnected && !el.classList.contains('on')));
  await p.click('#editTabs [data-part=sheet]');
  assert.equal(await p.locator('.sheet-item .lib-name').first().innerText(),'工坊验收');
  const item = await p.locator('.sheet-item').first().elementHandle();
  await item.click();
  assert(await item.evaluate(el => el.isConnected && !el.classList.contains('on')));
  await p.click('#editTabs [data-part=face]');
  for (const [w,h] of sizes) {
    await fit(w,h,['[data-top=desk]','#editTabs','#panel','[data-top=grant]','[data-top=copy]']);
    assert(await p.locator('[data-bind=title]').evaluate(el => el.clientWidth >= 150));
    assert(await p.locator('#panel').evaluate(el => el.scrollWidth <= el.clientWidth));
    if (w <= 960) {
      await p.click('#views [data-view=preview] .glyph');
      await p.click('.workshop-actions summary');
      await fit(w,h,['[data-top=png]','[data-top=sheet]','#cardPose','#toggle3D','#flipCard']);
      await p.keyboard.press('Escape');
      await p.click('#views [data-view=edit] .stamp');
    }
  }
  await p.goto(url+'?card=1');
  await p.waitForFunction(()=>window.__DL_READY__);
  assert(await p.locator('body > #card').evaluate(c => c.width===1500 && c.height===2100 &&
    c.getContext('2d').getImageData(750,1050,1,1).data[3]>0));
  assert.deepEqual(errors,[]);
  console.log('通过离线工坊首页、卡包、编辑与预览适配、卡库节点复用、拼盘同步和原尺寸卡面');
}
run(verify).catch(e => {console.error(e);process.exitCode=1;});

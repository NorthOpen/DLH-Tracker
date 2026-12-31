const assert = require('node:assert/strict');
const {run,url} = require('./browser.cjs');

run(async browser => {
  const errors = [];
  async function open(options) {
    const page = await browser.newPage(options);
    page.setDefaultTimeout(7500);
    page.on('pageerror',e => errors.push(e.message));
    await page.goto(url);
    await page.waitForSelector('.stacked canvas[width="1500"]');
    return page;
  }
  const p = await open({viewport:{width:1440,height:900}});
  const slots = p.locator('.hand-slot');
  const stack = slots.nth(1);
  const turn = async (card,theme) => {
    const small = await card.locator('.lift').boundingBox();
    await card.hover();
    await card.locator('.card-top').waitFor();
    assert(await card.locator('.card-action').evaluate(el=>el.inert));
    await card.locator('.card-top').click();
    assert((await card.locator('.lift').boundingBox()).width > small.width);
    assert(await card.locator('.card-action').evaluate((el,key)=>{
      const button = el.querySelector('[data-do=use]');
      const icon = button.querySelector('.boon-icon');
      const accent = window.__DL__.THEMES[key].accent;
      const swatch = document.createElement('span');
      swatch.style.color = accent;
      return !el.inert && el.querySelector('img').src === window.__DL_ASSETS__.cardback &&
        getComputedStyle(button).backgroundColor === swatch.style.color &&
        icon.src === window.__DL_ASSETS__['shop_icon_'+key] && getComputedStyle(icon).maskImage === 'none' &&
        el.querySelectorAll('.boon-icon').length === 1 && !el.querySelector('.boon-name');
    },theme));
  };
  const use = card => card.locator('[data-do=use]').click();
  assert.equal(await p.evaluate(()=>window.__DL__.library().cards.length),0);
  await turn(stack,'vitality');
  // 在翻转中的卡背范围内检查底牌是否透出。
  const pose = stack.locator('.boon-turn'), reserve = stack.locator('.reserve');
  await pose.evaluate(async el=>{
    el.style.transition='none';
    el.style.transform='rotateY(135deg)';
    await document.fonts.ready;
    await Promise.all([...el.querySelectorAll('img')].map(img=>img.decode()));
    await Promise.all(el.closest('.hand-slot').getAnimations({subtree:true}).map(a=>a.finished));
  });
  const box = await pose.boundingBox();
  const clip = {x:box.x+box.width*.2,y:box.y+box.height*.21,width:box.width*.6,height:box.height*.53};
  const withStack = await p.screenshot({clip});
  await reserve.evaluate(el=>el.style.visibility='hidden');
  const withoutStack = await p.screenshot({clip});
  // Edge 重新合成带透视和投影的图层时，单个色阶可能有 1～2 的舍入差。
  const maxDelta = await p.evaluate(async images=>{
    const [a,b] = await Promise.all(images.map(async png=>{
      const img = new Image();
      img.src = 'data:image/png;base64,'+png;
      await img.decode();
      const ctx = new OffscreenCanvas(img.width,img.height).getContext('2d');
      ctx.drawImage(img,0,0);
      return ctx.getImageData(0,0,img.width,img.height).data;
    }));
    return a.reduce((max,v,i)=>Math.max(max,Math.abs(v-b[i])),0);
  },[withStack,withoutStack].map(img=>img.toString('base64')));
  assert(maxDelta<=2,'底牌遮住了翻转中的卡背，最大通道差 '+maxDelta);
  await reserve.evaluate(el=>el.style.removeProperty('visibility'));
  await pose.evaluate(el=>el.removeAttribute('style'));
  await stack.locator('.turn-back').click();
  await stack.locator('.card-top').click();
  await use(stack);
  assert.equal(await stack.locator('strong').innerText(),'×1');
  assert.equal(await stack.locator('.reserve').count(),0);
  assert.equal(await slots.count(),3);
  await p.waitForFunction(()=>{
    const haze = document.querySelector('.boon-cast canvas:last-child');
    if (!haze) return false;
    const w=haze.width, h=haze.height, ctx=haze.getContext('2d');
    return [[0,0],[w-1,0],[0,h-1],[w-1,h-1]].every(([x,y])=>ctx.getImageData(x,y,1,1).data[3]>40)
      && !ctx.getImageData(w/2,h/2,1,1).data[3];
  });
  await p.mouse.move(0,0);
  await p.waitForSelector('.boon-cast',{state:'detached'});
  await turn(slots.first(),'spirit');
  await use(slots.first());
  assert.equal(await slots.count(),2);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('.boon-cast').count(),0);
  assert.equal(await slots.count(),3);
  await p.reload();
  await p.waitForSelector('.card-top canvas[width="1500"]');
  assert.equal(await stack.locator('strong').innerText(),'×1');
  assert.equal(await p.evaluate(()=>window.__DOMAIN_CARDS__.some(c=>c.id)),false);

  await p.click('#workshop');
  await p.click('#openPacks');
  await p.fill('#packSearch','裂光射击');
  await p.click('#packCopy');
  await p.click('[data-top=grant]');
  await p.click('#sheet [type=submit]');
  await p.waitForSelector('.hand-slot[data-index="3"] canvas[width="1500"]');
  await turn(slots.last(),'weapon');
  await slots.last().locator('[data-do=manage]').click();
  assert.equal(await p.inputValue('#sheet [name=count]'),'1');
  await p.keyboard.press('Escape');
  await p.click('#workshop');
  // 用工坊同一张牌的满版黑底逐像素对照，覆盖透明边角。
  assert(await p.evaluate(()=>{
    const app = window.__DL__;
    if (app.library().bgBlack) return false;
    app.getState().fullBleed = true;
    document.querySelector('[data-global=bgBlack]').click();
    app.render();
    const pixels = c => c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const hand = pixels(document.querySelector('.hand-slot:last-child .card-top canvas'));
    const editor = pixels(document.querySelector('#card'));
    for(let i=0;i<editor.length;i++) if(hand[i]!==editor[i]) return false;
    return true;
  }));
  await p.click('[data-top=desk]');
  await p.emulateMedia({reducedMotion:'reduce'});
  await slots.last().locator('.card-top').focus();
  await p.keyboard.press('Enter');
  await p.keyboard.press('Enter');
  assert.equal(await slots.count(),3);
  assert.equal(await p.locator('.boon-cast').count(),0);
  await p.close();

  const phone = await open({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  const first = phone.locator('.hand-slot').first();
  await first.tap();
  assert.equal(await phone.locator('.hand-slot.up:not(.flipped)').count(),1);
  await first.locator('.card-top').tap();
  await first.locator('[data-do=use]').tap();
  await phone.reload();
  await phone.waitForSelector('.hand-slot');
  assert.equal(await first.locator('.card-top canvas').getAttribute('aria-label'),'治疗仪式');
  assert.deepEqual(errors,[]);
  console.log('通过恩惠卡满版黑底、三类按钮、叠牌消耗、四角流光、撤销、键盘、减弱动效与触屏刷新');
}).catch(error=>{console.error(error);process.exitCode=1});

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {run,url} = require('./browser.cjs');

async function verify(browser) {
  const context = await browser.newContext({viewport:{width:1440,height:900},offline:true,hasTouch:true});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', error => errors.push(error.message));
  p.setDefaultTimeout(7000);
  const rows = p.locator('#libraryList .lib-item');
  const chosen = p.locator('.picking .lib-item[aria-pressed=true] .lib-name');
  const act = name => p.click('[data-act=lib-'+name+']');
  const store = () => p.evaluate(() => window.__DL__.library());
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('dlcard.store.v2')));
  const active = () => p.evaluate(() => window.__DL__.getState().id);
  const confirm = async () => {
    await p.click('#confirmCard [value=ok]');
    await p.waitForFunction(() => !document.querySelector('#deleteList').childElementCount);
  };
  await p.goto(url,{timeout:60000});
  await p.click('#workshop');
  await p.evaluate(() => {
    const api = window.__DL__;
    const card = (id,title,dlhTier) => ({...window.__DOMAIN_CARDS__[0],id,title,dlhTier});
    const gun = (id,title) => ({...api.guns[0],id,title});
    api.mergeLibrary({active:2,cards:[
      card('late','晚星',4),gun('left','试制甲'),card('early','试制乙',1),
      {...card('hidden','旧装备',1),mode:'wiki'},gun('right','短枪'),
      card('mid','中庭',2),card('same','晚星',4)
    ]});
  });
  const original = await saved();
  assert.deepEqual(await rows.locator('.lib-name').allTextContents(),['试制甲','短枪','试制乙','中庭','晚星','晚星']);
  await p.click('[data-part=sheet]');
  await p.click('[data-act=sheet-none]');
  await p.click('.sheet-item:has([data-sheet=early])');
  const first = await rows.first().elementHandle();
  await act('multi');
  assert(await p.isDisabled('[data-act=lib-delete]'));
  await rows.nth(1).click();
  await rows.nth(3).click({modifiers:['Shift']});
  assert.deepEqual(await chosen.allTextContents(),['短枪','试制乙','中庭']);
  assert.equal(await active(),'early');
  assert(await first.evaluate(el => el.isConnected));
  assert.equal(await p.locator('.sheet-item.on').count(),1);
  await p.fill('#libSearch','试制');
  assert.match(await p.innerText('#batchHidden'),/2 张/);
  await act('invert');
  assert.deepEqual(await chosen.allTextContents(),['试制甲']);
  await act('all');
  assert.equal(await chosen.count(),2);
  await p.fill('#libSearch','无匹配卡片');
  assert(await p.isDisabled('[data-act=lib-all]'));
  assert.match(await p.innerText('#batchHidden'),/4 张/);
  await act('clear');
  assert(await p.isDisabled('[data-act=lib-copy]'));
  await p.fill('#libSearch','');
  await p.click('[data-filter=gun]');
  await act('all');
  await p.click('[data-filter=dlh]');
  await rows.nth(0).click();
  assert.match(await p.innerText('#batchCount'),/3 张/);
  const [download] = await Promise.all([p.waitForEvent('download'),act('export')]);
  const pack = JSON.parse(await fs.readFile(await download.path(),'utf8'));
  assert.equal(pack.format,'DLH-cards-1');
  assert.deepEqual(pack.cards.map(c=>c.id),['left','right','early']);
  assert.equal(pack.active,2);
  await p.keyboard.press('Delete');
  await p.waitForSelector('#confirmCard[open]');
  assert.equal(await p.locator('#deleteList small').count(),2);
  assert.deepEqual(await p.locator('.delete-name').allTextContents(),['试制甲','短枪','试制乙']);
  await p.keyboard.press('Escape');
  await p.waitForSelector('#confirmCard',{state:'hidden'});
  assert.equal(await chosen.count(),1);
  assert.deepEqual(await saved(),original);
  await act('delete');
  await confirm();
  assert.equal(await active(),'mid');
  assert.deepEqual((await saved()).cards.map(c=>c.id),['late','hidden','mid','same']);
  assert.equal(await p.locator('.sheet-item.on').count(),0);
  await p.click('#toast button');
  assert.deepEqual(await saved(),original);
  assert.equal(await p.locator('.sheet-item.on').count(),1);

  await p.click('[data-filter=all]');
  await rows.last().click({modifiers:['Control']});
  await p.keyboard.press('Control+a');
  assert.equal(await chosen.count(),6);
  await p.keyboard.press('Escape');
  assert.equal(await chosen.count(),0);
  await rows.last().click({modifiers:['Control']});
  await act('delete');
  await confirm();
  assert.equal(await active(),'early');
  assert.deepEqual((await saved()).cards.map(c=>c.id),['late','left','early','hidden','right','mid']);
  await p.click('#toast button');
  await p.fill('#libSearch','试制');
  await act('multi');
  await act('all');
  await act('copy');
  const copied = await saved();
  assert.equal(new Set(copied.cards.map(c=>c.id)).size,9);
  assert.deepEqual(copied.cards.slice(1,5).map(c=>c.title),['试制甲','试制甲','试制乙','试制乙']);
  await p.reload({timeout:60000});
  await p.click('#workshop');
  assert.equal(await rows.count(),8);
  assert.equal(await chosen.count(),0);
  await p.setViewportSize({width:390,height:844});
  await p.tap('#views [data-view=library]');
  await p.tap('#libMulti');
  await rows.nth(1).tap();
  assert.equal(await chosen.count(),1);
  for (const [width,height] of [[320,568],[640,360],[844,390],[768,1024],[1024,768],[1440,900]]) {
    await p.setViewportSize({width,height});
    const outside = await p.evaluate(() => ['#libMulti','.batch-summary','.batch-select','#libraryList','.batch-tools'].filter(sel=>{
      const el = document.querySelector(sel), r = el.getBoundingClientRect();
      return !r.width || el.scrollWidth>el.clientWidth+1 || r.left<0 || r.top<0 || r.right>innerWidth+1 || r.bottom>innerHeight+1;
    }));
    assert.deepEqual(outside,[],width+'×'+height+' 卡库管理控件');
  }
  await p.setViewportSize({width:390,height:844});
  await p.tap('[data-act=lib-all]');
  await p.tap('[data-act=lib-delete]');
  await confirm();
  assert(await p.isVisible('.workshop-start'));
  assert.deepEqual((await saved()).cards.map(c=>c.id),['hidden']);
  await p.tap('#toast button');
  assert.deepEqual(await saved(),copied);
  const other = await context.newPage();
  await other.goto(url,{timeout:60000});
  await other.waitForFunction(() => window.__DL_READY__);
  await p.tap('#libMulti');
  await rows.first().tap();
  await act('delete');
  await confirm();
  await other.evaluate(data => localStorage.setItem('dlcard.store.v2',JSON.stringify(data)),copied);
  await p.waitForFunction(() => window.__DL__.store().cards.length === 9);
  await p.tap('#toast button');
  assert.match(await p.innerText('#toast'),/无法撤销/);
  assert.deepEqual(await saved(),copied);
  await other.close();
  await p.tap('#libMulti');
  await p.tap('[data-act=lib-all]');
  await act('delete');
  await p.evaluate(() => {
    const key = 'dlcard.store.v2';
    localStorage.setItem(key,localStorage.getItem(key)+' ');
  });
  await confirm();
  assert.equal(await p.innerText('#saveState'),'未保存');
  assert.deepEqual(await store(),copied);
  assert.deepEqual(await saved(),copied);
  assert.equal(await chosen.count(),8);
  assert.deepEqual(errors,[]);
  console.log('通过多选与筛选、批量操作、删除确认与撤销、拼盘独立性、手机触控和存储冲突保护');
}

run(verify).catch(e=>{console.error(e);process.exitCode=1;});

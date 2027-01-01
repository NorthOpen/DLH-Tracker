const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {tmpdir} = require('node:os');
const {pathToFileURL} = require('node:url');
const {root, url, run} = require('./browser.cjs');

async function pickPatron(page, key) {
  await page.click('.logotype [data-pick-patron="'+key+'"]');
}

async function checkCleanUrl(browser) {
  const page = await browser.newPage({offline:true, reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const site = 'https://dlht.test/';
  const out = path.join(root,'DeadLockHeart-CharacterSheet','out');
  await page.route('**/*', route => {
    const request = route.request().url();
    if (request === site) return route.fulfill({path:path.join(root,'index.html')});
    if (!request.startsWith(site)) return route.abort();
    const file = path.resolve(root,decodeURIComponent(new URL(request).pathname.slice(1)));
    if (!file.startsWith(out + path.sep)) return route.abort();
    return route.fulfill({path:file === path.join(out,'车卡器入口') ? file+'.html' : file});
  });
  await page.goto(site);
  // 模拟 Pages 重定向后的最终地址，仍由同一份静态 HTML 提供内容。
  await page.locator('#characterStudio iframe').evaluate(frame => {
    frame.dataset.src = frame.dataset.src.replace(/\.html$/, '');
  });
  await pickPatron(page,'archmother');
  await page.click('#characters');
  const sheet = page.frameLocator('#characterStudio iframe');
  await sheet.locator('input[name=name]').waitFor();
  await page.locator('.sheet-stage:not([aria-busy])').waitFor();
  assert.equal(await sheet.locator('html').getAttribute('data-dlht'),'sheet');
  await sheet.locator('html[data-patron=archmother]').waitFor();
  await page.locator('#characterStudio[data-patron=archmother]').waitFor();
  assert(await sheet.locator('html').evaluate(el => !!getComputedStyle(el).getPropertyValue('--ink')));
  await sheet.getByText('选择武器',{exact:true}).first().click();
  await sheet.locator('#gunShelf .dlh-stage').waitFor();
  await page.click('#leaveStudio');
  await page.click('#roster');
  await page.click('[data-host=lineup]:visible');
  assert(await page.isVisible('.player-tools [data-do=read-player]'));
  await page.close();
  console.log('通过：无后缀车卡器入口、嵌入配色、枪械卡及角色读取入口');
}

run(async browser => {
  await checkCleanUrl(browser);
  const context = await browser.newContext({offline:true, viewport:{width:1366,height:820}});
  context.setDefaultTimeout(12000);
  const errors = [];
  context.on('page', page => page.on('pageerror', err => errors.push(err.message)));
  context.on('request', request => {
    if (/^https?:/.test(request.url())) errors.push(request.url());
  });
  const desk = await context.newPage();
  await desk.goto(url);
  assert.equal(await desk.getAttribute('#characterStudio iframe','src'),null);
  await desk.click('#characters');
  assert(await desk.isHidden('#desk'));
  assert.equal(desk.url(),url);
  const sheet = desk.frameLocator('#characterStudio iframe');
  const changeTheme = async key => {
    await desk.click('#leaveStudio');
    await pickPatron(desk,key);
    await desk.click('#characters');
  };
  const checkTheme = async key => {
    await desk.locator('#characterStudio[data-patron="'+key+'"]').waitFor();
    await sheet.locator('html[data-patron="'+key+'"]').waitFor();
    assert.equal(await desk.getAttribute('[data-pick-patron="'+key+'"]','aria-pressed'),'true');
    assert.equal(await sheet.locator('.patron-picker').count(),0);
  };
  await checkTheme('hiddenking');
  await desk.locator('.sheet-stage:not([aria-busy])').waitFor();
  assert(await desk.locator('#leaveStudio img').evaluate(n=>n.naturalWidth>0 && n.src===document.querySelector('.logotype img').src));
  const spread = sheet.locator('[aria-label=更多] ~ button').last();
  await spread.click();
  await sheet.locator('.tabs-container').nth(1).waitFor();
  for (const width of [1920,1440,1366,1024]) {
    await desk.setViewportSize({width,height:820});
    const fits = await sheet.locator('html').evaluate(async html=>{
      await Promise.all(html.getAnimations({subtree:true}).filter(a=>a instanceof html.ownerDocument.defaultView.CSSTransition).map(a=>a.finished.catch(()=>{})));
      const areas = [...html.querySelectorAll('button[title="打开存档管理"],.tabs-container')].map(el=>el.getBoundingClientRect());
      return areas.length===3 && html.scrollWidth<=html.clientWidth+1 &&
        areas[0].left>=0 && areas[0].right<=html.clientWidth+1 && areas[0].width>0 &&
        areas.every((a,i)=>areas.slice(i+1).every(b=>a.right<=b.left+1 || b.right<=a.left+1 || a.bottom<=b.top+1 || b.bottom<=a.top+1));
    });
    assert(fits,'双页的存档按钮和页签不应重叠 '+width);
  }
  await desk.setViewportSize({width:1366,height:820});
  await spread.click();
  await sheet.locator('.tabs-container').nth(1).waitFor({state:'detached'});
  await sheet.locator('input[name=name]').fill('调查员');
  await sheet.locator('input[name=name]').press('Tab');
  await changeTheme('archmother');
  await checkTheme('archmother');
  assert.equal(await sheet.locator('input[name=name]').inputValue(),'调查员');
  await desk.click('#leaveStudio');
  await desk.click('#workshop');
  await desk.click('#app [data-top=desk]');
  await desk.click('#characters');
  assert.equal(await sheet.locator('input[name=name]').inputValue(),'调查员');
  assert.equal(context.pages().length,1);
  await sheet.getByRole('button',{name:'导出',exact:true}).click();
  const download = desk.waitForEvent('download');
  await sheet.getByText('导出JSON',{exact:true}).click();
  const exported = JSON.parse(await fs.readFile(await (await download).path(),'utf8'));
  assert.equal(exported.name,'调查员');
  const readPlayer = desk.locator('.player-tools [data-do=read-player]');
  await desk.click('#leaveStudio');
  await desk.click('#roster');
  await desk.click('[data-host=lineup]:visible');
  await readPlayer.click();
  await desk.waitForSelector('[name=p4name]');
  assert.equal(await desk.inputValue('[name=p4name]'),'调查员');
  await desk.fill('[name=p0name]','保留这份草稿');
  const fromRoster = desk.locator('.player-tools [data-do=characters]');
  await fromRoster.click();
  await desk.click('#leaveStudio');
  assert.equal(await desk.inputValue('[name=p0name]'),'保留这份草稿');
  await fromRoster.click();
  await sheet.locator('input[name=name]').fill('新队员');
  await desk.click('#leaveStudio');
  await readPlayer.click();
  await desk.waitForSelector('[name=p5name]');
  assert.equal(await desk.inputValue('[name=p5name]'),'新队员');
  assert.equal(await desk.inputValue('[name=p0name]'),'保留这份草稿');
  await desk.click('#sheet [type=submit]');
  assert.equal(await desk.locator('.player').count(),6);
  await desk.keyboard.press('Control+z');
  assert.equal(await desk.locator('.player').count(),4);
  await desk.click('#roster');
  await desk.click('[data-host=lineup]:visible');

  const importPlayer = async data => {
    const picker = desk.waitForEvent('filechooser');
    await desk.click('[data-do=import-player]');
    await (await picker).setFiles({name:'actor.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(data))});
    await desk.waitForSelector('#sheet [type=submit]:enabled');
  };
  const player = desk.locator('.squad[data-side="0"] .member');
  await importPlayer({format:'DLH-1'});
  await desk.waitForSelector('#sheet .message:not(:empty)');
  assert.equal(await player.count(),4);
  await importPlayer(exported);
  await desk.waitForSelector('[name=p4name]');
  assert.equal(await desk.inputValue('[name=p4name]'),'调查员');
  await desk.keyboard.press('Escape');
  assert.equal(await desk.locator('.player').count(),4);

  await desk.click('#roster');
  await desk.click('[data-host=lineup]:visible');
  const image = await fs.readFile(path.join(root,'art/DLH-8.png'),'base64');
  const marked = {...exported, characterImage:'data:image/png;base64,'+image,
    hpMax:'7',hp:[true,true,false],armorMax:3,armorBoxes:[true,false,false],
    stressMax:6,stress:[true,true,true],hope:4,hopeMax:7};
  for (const bad of [{hope:8},{hp:[1]},{characterImage:'https://example.invalid/avatar.png'}]) {
    await importPlayer({...marked,...bad});
    await desk.waitForSelector('#sheet .message:not(:empty)');
    assert.equal(await player.count(),4);
  }
  await importPlayer(marked);
  await importPlayer({...marked,armorMax:0,armorBoxes:[]});
  await desk.click('#sheet [type=submit]');
  const actors = desk.locator('.player');
  assert.equal(await actors.count(),6);
  assert.deepEqual(await actors.nth(4).locator('.amount').evaluateAll(
    nodes => nodes.map(node => node.getAttribute('aria-label'))),
    ['生命 5/7','护甲 2/3','压力 3/6','希望 4/7']);
  assert.equal(await actors.nth(4).locator('.photo img').getAttribute('src'),marked.characterImage);
  await actors.nth(5).locator('.actor-name').click();
  assert.equal(await desk.inputValue('[name=m1]'),'0');
  await desk.click('#sheet [type=submit]');
  await desk.click('#gear');
  const backup = desk.waitForEvent('download');
  await desk.click('[data-do=backup]');
  const {table} = JSON.parse(await fs.readFile(await (await backup).path(),'utf8'));
  assert.deepEqual(await desk.evaluate(t => Campaign.validated(t).players[5].values[1],table),[0,0]);
  await desk.reload();
  await desk.waitForSelector('.player[data-pos="5"]');
  assert.equal(await actors.nth(5).locator('.actor-name b').innerText(),'调查员');
  const activePage = sheet.locator('[role=tabpanel][data-state=active] .a4-page');
  const checkPageWidth = async () => {
    const fits = await activePage.evaluate(node => {
      const doc = node.ownerDocument.documentElement;
      return doc.scrollWidth <= doc.clientWidth + 1 && node.scrollWidth <= node.clientWidth + 1 &&
        node.clientWidth >= Math.min(doc.clientWidth - 32, 650);
    });
    assert(fits, '车卡器主页面宽度应适配窗口');
  };
  for (const width of [1366,861,768,390,320]) {
    await desk.setViewportSize({width,height:820});
    await desk.click('#roster');
    await desk.click('[data-host=lineup]:visible');
    await fromRoster.waitFor();
    assert(await desk.locator('.player-tools').evaluate(node => node.scrollWidth <= node.clientWidth));
    await desk.keyboard.press('Escape');
    await desk.click('#characters');
    await desk.waitForFunction(() => {
      const iframe = document.querySelector('#characterStudio iframe').getBoundingClientRect();
      return Math.abs(iframe.width-innerWidth)<1 && Math.abs(iframe.height-innerHeight)<1;
    });
    assert.equal(await sheet.locator('input[name=name]').inputValue(),'新队员');
    await checkTheme('archmother');
    assert(await sheet.locator('.tabs-container').first().evaluate(node => {
      const doc = node.ownerDocument;
      const saves = doc.querySelector('button[title="打开存档管理"]').getBoundingClientRect();
      return node.scrollWidth <= node.clientWidth + 1 &&
        node.getBoundingClientRect().right <= (saves.width ? saves.left : doc.documentElement.clientWidth) + 1;
    }), '存档按钮不能遮住页签');
    await checkPageWidth();
    const attributes = activePage.locator('.grid-cols-3:has([data-testid^=attribute-upgrade]) input');
    assert.equal(await attributes.count(),6);
    assert(await attributes.first().evaluate(n => parseFloat(getComputedStyle(n).fontSize) >= 16));
    await sheet.getByRole('tab',{name:'卡组与成长'}).click();
    await sheet.getByRole('button',{name:/聚焦卡组/}).waitFor();
    await checkPageWidth();
    await sheet.getByRole('tab',{name:'人物档案'}).click();
    await attributes.first().waitFor();
    if (width === 1366) {
      await desk.emulateMedia({media:'print'});
      const printWidth = await activePage.evaluate(node => parseFloat(getComputedStyle(node).width));
      assert(Math.abs(printWidth - 210 * 96 / 25.4) < 1);
      await desk.emulateMedia({media:'screen'});
    }
    if (width === 320) {
      await changeTheme('hiddenking');
      await checkTheme('hiddenking');
      await sheet.getByText('选择武器',{exact:true}).first().click();
      await sheet.getByRole('button',{name:'等级筛选'}).click();
      await sheet.getByRole('menuitemcheckbox',{name:'T1'}).click();
      await desk.keyboard.press('Escape');
      await sheet.getByRole('menu').waitFor({state:'hidden'});
      const search = sheet.getByLabel('搜索武器',{exact:true});
      await search.fill('阔剑');
      const weapon = sheet.locator('tr[aria-label="选择武器 阔剑"]');
      assert(await weapon.evaluate(row => row.scrollWidth <= row.clientWidth &&
        row.getBoundingClientRect().right <= row.ownerDocument.documentElement.clientWidth));
      await weapon.click();
      await activePage.getByText('阔剑',{exact:true}).first().waitFor();
      await sheet.getByText('选择护甲',{exact:true}).first().click();
      await sheet.locator('tr[aria-label="选择护甲 填充布甲"]').click();
      assert.equal(await activePage.locator('input[name=armorMax]').inputValue(),'3');
      await checkPageWidth();
    }
    await desk.click('#leaveStudio');
  }
  // 模拟客户端未挂载，重新加载应能在同一窗口恢复。
  const retry = await context.newPage();
  await retry.goto(url);
  const frame = retry.locator('#characterStudio iframe');
  const entry = await frame.getAttribute('data-src');
  await frame.evaluate(node => { node.dataset.src = 'about:blank'; });
  await retry.click('#characters');
  await retry.locator('.sheet-stage[aria-busy=true] .sheet-arrival').waitFor();
  await retry.locator('.sheet-stack img').first().evaluate(n=>n.decode());
  await retry.locator('.sheet-retry button').waitFor({timeout:18000});
  assert(await retry.isVisible('#leaveStudio'));
  await frame.evaluate((node,src) => { node.dataset.src = src; },entry);
  await retry.click('.sheet-retry button');
  await retry.frameLocator('#characterStudio iframe').locator('input[name=name]').waitFor();
  assert(await retry.isHidden('.sheet-retry'));
  await retry.click('#leaveStudio');
  await retry.click('#roster');
  await retry.click('[data-host=lineup]:visible');
  assert(await retry.isVisible('.player-tools [data-do=read-player]'));
  await retry.close();

  const dir = await fs.mkdtemp(path.join(tmpdir(),'dlht-'));
  const standalone = path.join(dir,'index.html');
  await fs.copyFile(path.join(root,'index.html'),standalone);
  try {
    await desk.goto(pathToFileURL(standalone).href);
    await desk.click('#roster');
    await desk.click('[data-host=lineup]:visible');
    assert(await desk.isHidden('#characters'));
    assert(await fromRoster.isHidden());
    assert(await readPlayer.isHidden());
    const before = await player.count();
    await importPlayer(exported);
    assert.equal(await player.count(),before+1);
  } finally {
    await fs.unlink(standalone);
    await fs.rmdir(dir);
  }
  assert.deepEqual(errors,[]);
  console.log('通过：同页开关、两套配色与刷新记忆、工坊切换、保留编辑、主持人读取当前角色、保留草稿、撤销、JSON 导入与导出、资源与立绘、无甲备份、刷新、档案与卡组布局、打印宽度、启动重试、单文件桌面');
}).catch(error => { console.error(error); process.exitCode = 1; });

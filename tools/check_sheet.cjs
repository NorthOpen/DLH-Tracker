const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {tmpdir} = require('node:os');
const {pathToFileURL} = require('node:url');
const {root, url, run} = require('./browser.cjs');

run(async browser => {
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
  await sheet.locator('input[name=name]').fill('调查员');
  await sheet.locator('input[name=name]').press('Tab');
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
  await desk.click('#sendPlayer');
  await desk.waitForSelector('[name=p4name]');
  assert.equal(await desk.inputValue('[name=p4name]'),'调查员');
  await desk.fill('[name=p0name]','保留这份草稿');
  const fromRoster = desk.locator('.player-tools [data-do=characters]');
  await fromRoster.click();
  await desk.click('#leaveStudio');
  assert.equal(await desk.inputValue('[name=p0name]'),'保留这份草稿');
  await fromRoster.click();
  await sheet.locator('input[name=name]').fill('新队员');
  await desk.click('#sendPlayer');
  await desk.waitForSelector('[name=p5name]');
  assert.equal(await desk.inputValue('[name=p5name]'),'新队员');
  assert.equal(await desk.inputValue('[name=p0name]'),'保留这份草稿');
  await desk.click('#sheet [type=submit]');
  assert.equal(await desk.locator('.player').count(),6);
  await desk.keyboard.press('Control+z');
  assert.equal(await desk.locator('.player').count(),4);
  await desk.click('#roster');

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
    await fromRoster.waitFor();
    assert(await desk.locator('.player-tools').evaluate(node => node.scrollWidth <= node.clientWidth));
    await desk.keyboard.press('Escape');
    await desk.click('#characters');
    await desk.waitForFunction(() => {
      const iframe = document.querySelector('#characterStudio iframe').getBoundingClientRect();
      return Math.abs(iframe.width-innerWidth)<1 && Math.abs(iframe.bottom-innerHeight)<1;
    });
    assert.equal(await sheet.locator('input[name=name]').inputValue(),'新队员');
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
  const dir = await fs.mkdtemp(path.join(tmpdir(),'dlht-'));
  const standalone = path.join(dir,'index.html');
  await fs.copyFile(path.join(root,'index.html'),standalone);
  try {
    await desk.goto(pathToFileURL(standalone).href);
    await desk.click('#roster');
    assert(await desk.isHidden('#characters'));
    assert(await fromRoster.isHidden());
    const before = await player.count();
    await importPlayer(exported);
    assert.equal(await player.count(),before+1);
  } finally {
    await fs.unlink(standalone);
    await fs.rmdir(dir);
  }
  assert.deepEqual(errors,[]);
  console.log('通过：同页开关、工坊切换、保留编辑、加入桌面、主持人草稿、撤销、JSON 导入与导出、资源与立绘、无甲备份、刷新、档案与卡组布局、打印宽度、单文件桌面');
}).catch(error => { console.error(error); process.exitCode = 1; });

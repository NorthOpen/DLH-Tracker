/* 只在临时浏览器上下文里测试，不打开用户的浏览器资料。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const url = pathToFileURL(path.join(root, 'index.html')).href;

async function verify(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  const click = selector => p.locator(selector).first().click();
  const act = key => click('[data-do="' + key + '"]');
  const value = selector => p.locator(selector).first().innerText();
  const field = (name, val) => p.fill('#sheet [name="' + name + '"]', String(val));
  const save = async () => {
    await click('#sheet [type=submit]');
    await p.waitForSelector('#sheet', { state: 'hidden' });
  };
  const roster = async (players, enemies) => {
    await act('roster');
    await field('size0', players);
    await field('size1', enemies);
    await save();
    assert.equal(await p.locator('.actor').count(), players + enemies);
    if (players + enemies <= 8) assert(await p.isHidden('#forward'));
  };
  const library = () => p.evaluate(() => localStorage.getItem('dlcard.store.v2'));
  const refresh = async () => {
    await p.reload();
    await p.waitForSelector('.actor');
  };

  await p.goto(url);
  await p.waitForSelector('.actor');
  const background = await fs.readFile(path.join(root,'background.jpg'));
  assert(await p.locator('.city img').evaluate(async (img,size) => {
    await img.decode();
    return img.naturalWidth > 0 && img.src === window.__DESK_ART__.background &&
      img.src.length === 'data:image/jpeg;base64,'.length + 4*Math.ceil(size/3);
  },background.length));
  await p.evaluate(() => {
    const first = { ...window.__DL__.defaultState(), id:'c1', title:'旧装备' };
    const second = {
      ...first, id:'c2', title:'测试卡', mode:'dlh', dlhTier:4,
      iconSrc:'custom:55', iconData:window.__DL_ASSETS__.dlh_mark
    };
    localStorage.setItem('dlcard.store.v2', JSON.stringify({ cards:[first,second], active:1, bgBlack:true }));
  });
  const original = await library();
  await refresh();
  // 主持人草稿取消、换位、资源、编队和上传。
  const hostButton = (side,action,index = 0) => p.locator('.squad[data-side="' + side + '"] [data-do="' + action + '"]').nth(index).click();
  assert.equal(await p.locator('.photo.unassigned .silhouette').count(), 4);
  await act('roster');
  await field('p0name','取消改名');
  await field('p0v0',1);
  await field('size1',2);
  await p.keyboard.press('Escape');
  assert.equal(await value('.actor-name'),'薇拉·凯恩');
  assert.equal(await p.locator('.enemy').count(),0);
  await act('roster');
  await field('p0name','调查员');
  await field('p0m0',9);
  await field('p0v0',7);
  await p.setInputFiles('.member input[type=file] >> nth=0',path.join(root,'assets/covers/02-broadway.jpg'));
  await p.waitForSelector('.headshot img:not([hidden])');
  await hostButton(0,'later');
  await field('size1',1);
  await field('e0name','巡逻队长');
  await hostButton(1,'copy');
  await field('e1name','巡警');
  await field('group','夜巡队');
  await hostButton(1,'remember');
  await hostButton(1,'bench');
  await field('e0v0',2);
  await save();
  await refresh();
  assert.equal(await value('.chosen .actor-name'),'调查员');
  assert.equal(await p.locator('.chosen .amount').first().getAttribute('aria-label'),'生命 7/9');
  assert.equal(await value('.enemy .actor-name'),'巡警');
  assert(await p.isVisible('.chosen .photo img'));
  await act('roster');
  await hostButton(1,'deploy');
  assert.equal(await p.inputValue('[name=e0name]'),'巡逻队长');
  assert.equal(await p.inputValue('[name=e1v0]'),'2');
  await hostButton(0,'earlier',1);
  await save();
  assert.equal(await p.locator('.enemy').count(),2);
  assert.equal(await value('.actor-name'),'调查员');
  assert.equal(await value('.enemy .actor-name'),'巡逻队长');
  await act('rel-edit');
  assert.equal(await p.locator('.picker input').count(),55);
  await click('.picker label[title="医院"]');
  await save();
  await act('rel-edit');
  assert(await p.isChecked('input[value="hospital-fill"]'));
  await p.keyboard.press('Escape');
  await act('clock-add');
  await field('name','夜巡到场');
  assert.equal(await p.inputValue('[name=marks]'),'0');
  await save();
  const last = p.locator('.clock').last();
  const mark = () => last.locator('.dial').click();
  assert.equal(await last.locator('strong').innerText(),'0');
  assert(await last.locator('[data-do=rewind]').isDisabled());
  await mark();
  await last.locator('[data-do=rewind]').click();
  for (let i=1; i<=3; i++) {
    await mark();
    assert.equal(await last.locator('strong').innerText(),String(i));
  }
  await refresh();
  assert.equal(await last.locator('strong').innerText(),'3');
  await mark();
  assert.equal(await p.locator('.clock').count(),3);
  assert.equal(await value('.heat-caption strong'),'3');
  await p.keyboard.press('Control+z');
  assert.equal(await last.locator('strong').innerText(),'3');
  await mark();

  await roster(4, 4);
  // 显隐只改变本窗口的竖卡，阵容变化、刷新和编辑都应保留选择。
  const visibleStats = () => p.locator('.actor .stats:visible').count();
  assert.equal(await visibleStats(),8);
  await act('toggle-stats');
  assert.equal(await visibleStats(),0);
  assert.equal(await p.locator('.actor-name:visible').count(),8);
  assert.equal(await p.locator('.hand-slot:visible').count(),5);
  await act('battle');
  assert.equal(await visibleStats(),0);
  await act('battle');
  await refresh();
  assert.equal(await visibleStats(),0);
  await act('roster');
  await field('p0v0',5);
  await field('e0v0',3);
  await p.focus('#sheet [name=group]');
  await p.keyboard.press('h');
  assert.equal(await p.inputValue('#sheet [name=group]'),'h');
  await save();
  assert.equal(await visibleStats(),0);
  await p.keyboard.press('h');
  assert.equal(await visibleStats(),8);
  assert.equal(await p.locator('.player .amount').first().getAttribute('aria-label'),'生命 5/9');
  assert.equal(await p.locator('.enemy .amount').first().getAttribute('aria-label'),'生命 3/8');
  await p.keyboard.press('h');
  await p.keyboard.press('Control+z');
  assert.equal(await visibleStats(),0);
  await act('toggle-stats');
  assert.equal(await p.locator('.player .amount').first().getAttribute('aria-label'),'生命 7/9');
  await click('.enemy .actor-name');
  await field('name', '测试敌人');
  await field('v0', 4);
  await p.setInputFiles('#sheet [type=file]', path.join(root,'assets/covers/02-broadway.jpg'));
  await save();
  await click('.player[data-pos="2"] .portrait-hit');
  assert.equal(await value('.chosen .actor-name'), '艾琳');
  assert.equal(await p.locator('.hand-slot').count(),5);
  await act('grant');
  assert.equal(await p.locator('[name=recipient]').count(),0);
  await p.selectOption('#sheet [name=index]', '1');
  await field('count', 5);
  await save();
  assert.equal(await value('.chosen .actor-name'), '艾琳');
  assert.equal(await value('.hand-slot strong'),'×5');
  await click('.player[data-pos="0"] .portrait-hit');
  assert.equal(await value('.hand-slot strong'),'×5');
  assert.equal(await p.locator('.hand-slot canvas').first().getAttribute('aria-label'),'测试卡');
  await roster(8, 0);
  await roster(1, 0);
  assert.equal(await value('.hand-slot strong'),'×5');
  await refresh();
  await roster(3, 5);
  assert.equal(await value('.enemy .actor-name'), '测试敌人');
  assert((await value('.enemy .amount')).startsWith('4'));
  await act('next');
  await click('.player[data-pos="1"] .portrait-hit');
  assert.equal(await value('.hand-slot strong'), '×5');
  const card = p.locator('.hand-slot').first();
  const canvas = await card.locator('canvas').elementHandle();
  assert.equal(await canvas.getAttribute('aria-label'), '测试卡');
  await card.hover({ force: true });
  await p.waitForSelector('.up .card-action:not([inert])');
  assert(await canvas.evaluate(c => c.closest('.hand-slot').classList.contains('up') && c.width === 1500));
  await click('.up [data-do=use]');
  await p.mouse.move(5, 5);
  assert.equal(await value('.hand-slot strong'), '×4');
  await act('grant');
  await p.selectOption('#sheet [name=index]', '1');
  await field('count', 2);
  await save();
  assert.equal(await value('.hand-slot strong'),'×6');
  await roster(6, 6);
  assert(await p.isVisible('#forward'));
  await act('forward');
  await p.waitForSelector('#back');
  await roster(4, 0);
  assert.equal(await library(), original);

  await act('advance');
  await act('advance');
  assert.equal(await value('.heat-caption strong'), '4');
  await p.keyboard.press('Control+z');
  assert.equal(await value('.heat-caption strong'), '3');
  await act('clock-add');
  await field('name', '读秒');
  await p.selectOption('#sheet [name=type]', 'seconds');
  await field('min', 0);
  await field('sec', 3);
  await p.check('#sheet [name=raise]');
  await save();
  await p.locator('.clock .dial').last().click();
  await refresh();
  assert.equal(await p.locator('.clock').count(), 4);
  await p.locator('.clock .dial').last().click();
  await refresh();
  await p.waitForFunction(() => document.querySelectorAll('.clock').length === 3);
  assert.equal(await value('.heat-caption strong'), '4');

  await act('menu');
  await act('editor');
  assert.equal(await p.inputValue('[data-bind=title]'), '测试卡');
  await click('[data-act=lib-new][data-mode=dlh]');
  await p.fill('[data-bind=title]', '新卡');
  await click('[data-top=grant]');
  await save();
  assert.equal(JSON.parse(await library()).cards.length, 3);
  const download = p.waitForEvent('download');
  await act('menu');
  await act('backup');
  const filename = await (await download).path();
  const backup = JSON.parse(await fs.readFile(filename,'utf8'));
  assert.equal(backup.library.cards[1].title, '测试卡');
  assert.equal(backup.table.hand.length,7);
  assert.equal(backup.table.hand[5].count,6);
  assert(!backup.table.players.some(person => 'hand' in person));
  assert(!backup.table.enemies.some(person => 'hand' in person));
  assert.deepEqual(backup.table.squads[0].members,[0,1]);
  assert(backup.table.players[0].art.startsWith('data:image/'));
  assert.equal(backup.table.clocks[0].marks,3);
  assert(!('left' in backup.table.clocks[0]));
  assert(!('preset' in backup.table.players[0]));
  const legacy = structuredClone(backup);
  delete legacy.table.squads;
  // 复现旧的个人手牌，包含离场玩家、大额叠加、同 ID 不同内容的历史卡面。
  for (const person of [...legacy.table.players,...legacy.table.enemies]) person.hand = [];
  const [a,b] = legacy.table.hand;
  delete legacy.table.hand;
  legacy.table.players[0].hand.push({...a,count:995});
  legacy.table.players[1].hand.push({...b,count:4});
  legacy.table.players.at(-1).hand.push({...a,count:9},{card:{...a.card,title:'旧版恩惠'},count:6});
  for (const c of legacy.table.clocks) {
    c.left = c.total - c.marks;
    delete c.marks;
  }
  legacy.table.players[0].preset = 'player';
  await act('menu');
  const legacyPicker = p.waitForEvent('filechooser');
  await act('restore');
  await (await legacyPicker).setFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
  await save();
  assert.equal(await value('.dial strong'),'3');
  assert(await p.isVisible('.player[data-pos="0"] .photo img'));
  assert.deepEqual(await p.locator('.hand-slot strong').allInnerTexts(),['×1004','×4','×6']);
  assert.equal(await p.locator('.hand-slot canvas').last().getAttribute('aria-label'),'旧版恩惠');
  await refresh();
  assert.deepEqual(await p.locator('.hand-slot strong').allInnerTexts(),['×1004','×4','×6']);
  await act('menu');
  await act('new');
  await save();
  assert.equal(await p.locator('.hand-slot').count(), 0);
  assert.equal(await p.getAttribute('#desk','data-heat'),'1');
  await act('menu');
  const picker = p.waitForEvent('filechooser');
  await act('restore');
  await (await picker).setFiles(filename);
  await save();
  assert.equal(await p.locator('.hand-slot').count(), 5);
  await act('next');
  assert.deepEqual(await p.locator('.hand-slot strong').allInnerTexts(),['×6','×1']);
  assert.equal(JSON.parse(await library()).cards.length, 3);
  const washes = new Set(), flames = new Set();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  for (let n = 1; n <= 6; n++) {
    await click('#heat [data-n="' + n + '"]');
    await p.mouse.move(1,1);
    const level = await p.evaluate(() => {
      const wash = getComputedStyle(document.querySelector('.city'),'::before');
      return {
        index:document.querySelector('#desk').dataset.heat,
        wash:wash.backgroundColor, strength:Number(wash.opacity),
        fire:getComputedStyle(document.querySelector('.fires .lit')).color,
        number:getComputedStyle(document.querySelector('.heat-caption strong')).color,
        active:document.querySelector('.fires [aria-pressed=true]').dataset.n,
        count:document.querySelectorAll('.fires .lit').length
      };
    });
    assert.equal(level.index,String(n));
    assert.equal(level.active,String(n));
    assert.equal(level.count,n);
    assert.equal(level.fire,level.number);
    assert(level.strength > 0 && level.strength < .5);
    washes.add(level.wash);
    flames.add(level.fire);
  }
  assert.equal(washes.size,6);
  assert.equal(flames.size,6);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await click('#heat [data-n="4"]');
  await act('advance');
  assert.equal(await p.getAttribute('#desk','data-heat'),'5');
  await p.keyboard.press('Control+z');
  assert.equal(await p.getAttribute('#desk','data-heat'),'4');
  const other = await context.newPage();
  await other.goto(url);
  await act('toggle-stats');
  await other.click('#heat [data-n="2"]');
  await p.waitForFunction(() => document.querySelector('.heat-caption strong').textContent === '2');
  assert.equal(await p.getAttribute('#desk','data-heat'),'2');
  assert.equal(await visibleStats(),0);
  assert(await other.locator('.actor .stats').first().isVisible());
  assert.deepEqual(errors, []);
  console.log('通过：卡库兼容、主持人、编队、立绘、关系图标、资源与双方数值显隐、全队恩惠与迁移、六档热度、标记与读秒、旧存档升级、备份恢复、标签页同步');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    headless: true
  });
  try { await verify(browser); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

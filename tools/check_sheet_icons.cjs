const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {root, url, run} = require('./browser.cjs');

async function check(browser,touch) {
  const context = await browser.newContext({viewport:{width:1366,height:800}, offline:true, hasTouch:touch});
  context.setDefaultTimeout(12000);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  await page.goto(url);
  await page.click('#characters');
  const sheet = page.frameLocator('#characterStudio iframe');
  const find = selector => sheet.locator(selector);
  const fits = node => node.evaluate(el => {
    const box = el.getBoundingClientRect();
    const viewport = el.ownerDocument.documentElement;
    return box.top >= -1 && box.bottom <= viewport.clientHeight + 1 &&
      box.left >= -1 && box.right <= viewport.clientWidth + 1 && el.scrollWidth <= el.clientWidth + 1;
  });
  const icon = async (node, name) => {
    const svg = fs.readFileSync(path.join(root,'art/sheet',name+'.svg'),'base64');
    const mask = await node.evaluate(el => getComputedStyle(el,'::before').maskImage);
    assert(mask.includes(svg), '未使用离线图标 '+name);
  };
  await find('input[name=name]').waitFor();
  await icon(find('.group:has([title="增加压力上限"]) > span').first(),'stress');
  const opener = find('button[aria-label="打开卡牌抽屉"]');
  await icon(opener,'cards');

  if (!touch) {
    // 每次使用浏览器临时存档，不接触用户的角色。
    await find('button[title="打开存档管理"]').first().click();
    const saves = find('.fixed.inset-0.z-50 > .max-w-4xl:has(.space-y-2.overflow-y-auto)');
    const longName = '港口档案'+'D'.repeat(50);
    page.once('dialog', prompt => prompt.accept(longName));
    await saves.getByRole('button',{name:'复制'}).first().click();
    await saves.getByText(longName,{exact:true}).waitFor();
    for (const [width,height] of [[1366,800],[320,600],[667,320]]) {
      await page.setViewportSize({width,height});
      assert(await fits(saves), '存档面板超出视口 '+width);
      assert(await saves.locator('.space-y-2').evaluate(el => el.scrollWidth <= el.clientWidth+1));
      const box = await saves.boundingBox(), close = await page.locator('#leaveStudio').boundingBox();
      assert(box.x >= close.x+close.width || box.y >= close.y+close.height, '存档与桌面关闭按钮重叠');
    }
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:1366,height:800});
  }
  await sheet.getByRole('tab',{name:'卡组与成长'}).click();
  const slots = find('[role=tabpanel][data-state=active] .grid-cols-4 > div > .group.h-16');
  await slots.nth(5).click();
  await find('.fixed .grid.justify-items-center .group').first().click({position:{x:20,y:22}});
  await slots.nth(5).locator('button[title="删除卡牌"]').waitFor();
  if (!touch) {
    await slots.nth(5).locator('[title="点击钉住卡牌"]').click();
    const pinned = find('.fixed > .bg-white > .cursor-grab');
    await icon(pinned.locator(':scope > span'),'pin');
    await pinned.locator('button').click();
    await pinned.waitFor({state:'hidden'});
  } else {
    await page.setViewportSize({width:320,height:640});
    await opener.tap();
    const drawer = find('.card-drawer-content');
    const preview = find('.fixed:has(> .card-drawer-content) + .fixed > .w-80');
    const card = drawer.locator('.w-72 .max-w-sm').first();
    const move = drawer.locator('button[title="移动到库存卡组"]');
    await icon(move,'treasure');
    await card.tap();
    await preview.waitFor();
    await preview.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    for (const [width,height] of [[320,640],[390,720],[665,320]]) {
      await page.setViewportSize({width,height});
      assert(await fits(preview), '抽屉预览超出视口 '+width);
      assert(await fits(move), '卡牌操作超出视口 '+width);
      const image = await card.boundingBox(), action = await move.boundingBox();
      assert(image.y+image.height <= action.y+1, '卡牌操作遮挡卡面');
    }
    await preview.tap();
    await preview.waitFor({state:'hidden'});
    await move.tap();
    await drawer.locator('.border-r > button').nth(1).tap();
    await drawer.locator('button[title="移动到聚焦卡组"]').tap();
    await drawer.locator('.border-r > button').first().tap();
    await move.waitFor();
    await drawer.locator('button[title="删除卡牌"]').tap();
    await move.waitFor({state:'hidden'});
  }
  assert.deepEqual(errors,[]);
  await context.close();
}

run(async browser => {
  await check(browser,false);
  await check(browser,true);
  console.log('通过：离线图标、长存档名与复制、钉住卡牌、触屏抽屉、横竖屏大图、聚焦与库存互移及删除');
}).catch(error => { console.error(error); process.exitCode=1; });

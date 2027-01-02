const path = require('node:path');
const { root,url,run } = require('./browser.cjs');

async function capture(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const save = name => page.screenshot({
    path:path.join(root,'preview/screenshots',name+'.png'), animations:'disabled'
  });
  await page.goto(url);
  await page.waitForSelector('.actor');
  await page.evaluate(() => document.fonts.ready);
  const hostShots = async ()=>{
    await page.click('#roster');
    await page.mouse.move(0,0);
    await save('host');
    await page.setViewportSize({width:390,height:844});
    await save('host-mobile');
    await page.setViewportSize({width:1440,height:900});
    await page.click('[data-host=archmother]');
    await page.click('[data-kind-key=environment]');
    await page.fill('[data-field=name]','城中高塔');
    await page.fill('[data-field=nameEn]','City Tower');
    await page.fill('[data-field=description]','电梯停在顶层。穿过最后一扇铁门，整座城市尽收眼底。');
    await page.click('[data-host=art]');
    await page.setInputFiles('.art-tools input',path.join(root,'art/desk/background.jpg'));
    await page.locator('.card-proof .scene-frame img').evaluate(img=>img.decode());
    await page.click('[data-host=profile]');
    await page.mouse.move(0,0);
    await save('host-environment');
    await page.setViewportSize({width:390,height:844});
    await save('host-environment-mobile');
    await page.setViewportSize({width:1440,height:900});
    page.once('dialog',d=>d.accept());
    await page.click('[data-kind-key=enemy]');
    await page.click('[data-host=lineup]:visible');
    await page.mouse.move(0,0);
    await save('host-lineup');
    await page.click('[data-host=hiddenking]');
    await page.keyboard.press('Escape');
  };
  if (process.argv.includes('--host')) return hostShots();
  await page.waitForSelector('.card-top canvas[width="1500"]');
  async function battleShots() {
    await page.click('#heat [data-n="5"]');
    await page.click('#roster');
    await page.click('[data-host=lineup]:visible');
    await page.fill('#sheet [name=size1]','4');
    await page.click('#sheet [type=submit]');
    for (const [actor,...names] of [['.player[data-pos="2"]','隐藏'],['.enemy[data-pos="2"]','死亡'],
      ['.enemy[data-pos="0"]','束缚','脆弱'],['.player[data-pos="1"]','昏迷']]) {
      await page.hover(actor);
      await page.click(actor+' .condition-bar');
      for (const name of names) await page.click('.condition-layout button[data-mark="'+name+'"]');
      if (names.includes('脆弱')) {
        await page.mouse.move(0,0);
        await page.locator('#sheet').screenshot({path:path.join(root,'preview/screenshots/conditions.png')});
      }
      await page.click('#sheet [type=submit]');
    }
    await page.mouse.move(0,0);
    await save('battle-eight');
    await page.click('[data-pick-patron=archmother]');
    await page.mouse.move(0,0);
    await save('battle-archmother');
    await page.click('[data-pick-patron=hiddenking]');
    await page.click('#statsToggle');
    await page.mouse.move(0,0);
    await save('stats-off');
  }
  if (process.argv.includes('--battle')) return battleShots();
  await save('desktop');
  await page.locator('.hand-slot').nth(1).hover();
  await save('hand');
  await page.mouse.move(0,0);
  await page.setViewportSize({width:390,height:844});
  await save('mobile');
  await page.setViewportSize({width:1440,height:900});
  const pick = async key => {
    await page.click('[data-pick-patron='+key+']');
    await page.mouse.move(0,0);
  };
  for (const [key,name] of [['hiddenking','characters'],['archmother','characters-archmother']]) {
    await pick(key);
    if (!await page.isVisible('#characters')) continue;
    await page.click('#characters');
    const sheet = page.frameLocator('#characterStudio iframe');
    await sheet.locator('html[data-patron='+key+'] input[name=name]').waitFor();
    await page.waitForSelector('.sheet-stage:not([aria-busy])');
    await sheet.locator('html').evaluate(() => document.fonts.ready);
    await page.mouse.move(0,0);
    await save(name);
    await page.setViewportSize({width:390,height:844});
    await save(name+'-mobile');
    await page.setViewportSize({width:1440,height:900});
    await page.click('#leaveStudio');
  }
  await page.click('#workshop');
  await page.waitForSelector('.legend-card:nth-child(3) canvas');
  await page.mouse.move(0,0);
  await save('workshop-archmother');
  await page.click('[data-top=desk]');
  await pick('hiddenking');
  await page.setViewportSize({width:390,height:844});
  await page.click('#workshop');
  await page.waitForSelector('.legend-card:nth-child(3) canvas');
  await save('workshop-mobile');
  await page.setViewportSize({width:1440,height:900});
  await save('workshop');
  await page.click('#openPacks');
  await page.waitForSelector('#packExport:enabled');
  await page.mouse.move(0,0);
  await save('official-packs');
  page.once('dialog', dialog => dialog.accept());
  await page.click('#packAll');
  await page.waitForSelector('#card');
  await page.waitForSelector('#toast.show',{state:'hidden'});
  await page.mouse.move(0,0);
  await save('editor-dlh');
  await page.click('[data-top=desk]');
  await pick('archmother');
  await page.click('#workshop');
  await page.mouse.move(0,0);
  await save('editor-archmother');
  await page.click('[data-top=desk]');
  await pick('hiddenking');
  await page.click('#workshop');
  await page.click('#libMulti');
  for (const i of [0,2,3]) await page.locator('.lib-item').nth(i).click();
  await page.mouse.move(0,0);
  await save('library');
  await page.setViewportSize({width:390,height:844});
  await page.click('#views [data-view=library]');
  await page.mouse.move(0,0);
  await save('library-mobile');
  await page.click('#views [data-view=edit]');
  await page.mouse.move(0,0);
  await save('editor-dlh-mobile');
  await page.setViewportSize({width:1440,height:900});
  await page.click('#openPacks');
  await page.click('[data-pack=gun]');
  await page.waitForSelector('#packExport:enabled');
  await page.click('#packCopy');
  await page.waitForSelector('#card[width="2100"]');
  await page.waitForSelector('#toast.show',{state:'hidden'});
  await page.mouse.move(0,0);
  await save('editor-gun');
  await page.click('[data-top=desk]');
  for (const [action,name] of [['rel-list','relations'],['clock-list','clocks']]) {
    await page.click('[data-do='+action+']');
    await page.mouse.move(0,0);
    await save(name);
    await page.keyboard.press('Escape');
  }
  await hostShots();
  await battleShots();
  if (await page.isVisible('#characters')) {
    await page.click('#characters');
    const sheet = page.frameLocator('#characterStudio iframe');
    await sheet.locator('html[data-patron=hiddenking] input[name=name]').waitFor();
    const snap = async (name, selector) => {
      await page.mouse.move(0,0);
      const images = sheet.locator(selector);
      await images.nth(2).waitFor();
      await images.evaluateAll(list => Promise.all(list.slice(0,3).map(img => img.decode())));
      await save(name);
    };
    await sheet.getByText('选择职业',{exact:true}).first().click();
    await snap('characters-classes','.fixed .group img');
    await page.keyboard.press('Escape');
    await sheet.getByText('选择武器',{exact:true}).first().click();
    await snap('arsenal','.dlh-plate[aria-hidden=false] .card-turn > .dlh-face img');
    await sheet.getByRole('button',{name:'装入武器栏',exact:true}).click();
    await sheet.getByRole('tab',{name:'卡组与成长'}).click();
    await sheet.locator('[role=tabpanel][data-state=active] .grid-cols-4 > div > .group.h-16').nth(5).click();
    await sheet.getByRole('button',{name:'异锁领域卡',exact:true}).click();
    await sheet.locator('.dlh-domain-nav').getByRole('button',{name:'Tier 1'}).click();
    await snap('domains','.dlh-domain-option img');
  }
  console.log('界面截图已写入 preview/screenshots/');
}

run(capture).catch(error => { console.error(error); process.exitCode = 1; });

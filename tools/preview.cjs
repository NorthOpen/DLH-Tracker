const path = require('node:path');
const { root,url,run } = require('./browser.cjs');

async function capture(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const save = name => page.screenshot({path:path.join(root,'preview/debug',name+'.png')});
  await page.goto(url);
  await page.waitForSelector('.actor');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector('.card-top canvas[width="1500"]');
  await save('desktop');
  await page.setViewportSize({width:390,height:844});
  await save('mobile');
  await page.click('#workshop');
  await page.waitForSelector('.workshop-start');
  await save('workshop-mobile');
  await page.setViewportSize({width:1440,height:900});
  await save('workshop');
  await page.click('[data-act=lib-new][data-mode=dlh]');
  await page.waitForSelector('#card');
  await save('editor-dlh');
  await page.click('[data-top=desk]');
  for (const [action,name] of [['rel-list','relations'],['clock-list','clocks'],['roster','host']]) {
    await page.click('[data-do='+action+']');
    await save(name);
    await page.keyboard.press('Escape');
  }
  await page.click('#roster');
  await page.fill('#sheet [name=size1]','4');
  await page.click('#sheet [type=submit]');
  await page.mouse.move(0,0);
  await save('battle-eight');
  await page.keyboard.press('h');
  await save('stats-off');
  await page.keyboard.press('h');
  await page.click('#battle');
  for (let i=1;i<=6;i++) {
    await page.click('#heat [data-n="'+i+'"]');
    await page.mouse.move(0,0);
    await save('heat-'+i);
  }
  console.log('已生成桌面和工坊的宽屏与手机截图，见 preview/debug/');
}

run(capture).catch(error => { console.error(error); process.exitCode = 1; });

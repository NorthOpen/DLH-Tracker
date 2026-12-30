const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { root,url,run } = require('./browser.cjs');

async function verify(browser) {
  const p = await browser.newPage({viewport:{width:1280,height:800}});
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
  const state = () => p.evaluate(()=>window.__DL__.getState());
  const click = selector => p.locator(selector).first().click();
  const tab = name => click('#editTabs [data-part='+name+']');
  const editor = () => click('.toolbar > [data-do=editor]');
  const download = async sel => {
    const [file] = await Promise.all([p.waitForEvent('download'),click(sel)]);
    return fs.readFile(await file.path());
  };
  await p.goto(url,{timeout:60000});
  await editor();
  await click('[data-act=lib-new][data-mode=dlh]');
  await p.fill('[data-bind=title]','测试领域卡');
  await click('[data-act=lib-new][data-mode=gun]');
  assert.equal((await state()).title,'');
  assert.equal((await state()).gunArt,'');
  assert.equal(await p.inputValue('#gunPreset'),'blank');
  assert.equal(await p.locator('#gunPreset optgroup').count(),5);
  assert.equal(await p.locator('#gunPreset optgroup option').count(),20);
  for (let i=0;i<20;i++) {
    await p.selectOption('#gunPreset',String(i));
    const result = await p.evaluate(async () => {
      const api=window.__DL__, card=api.readCard(api.getState());
      await api.preview(document.createElement('canvas'),card);
      const image = document.querySelector('.lib-item.on img');
      await image.decode();
      return [card.mode,!!card.gunNotes,api.render().overflow,image.naturalWidth>0];
    });
    assert.deepEqual(result,['gun',i>=15,false,true],'预设 '+i);
  }
  await p.selectOption('#gunPreset','blank');
  await p.fill('[data-bind=title]','测试火器');
  await p.fill('[data-bind=gunAttr]','本能或知识');
  await p.fill('[data-bind=gunDamage]','3');
  await p.selectOption('#gunPreset','0');
  await p.keyboard.press('Escape');
  assert.equal((await state()).title,'测试火器');
  await tab('effects');
  await click('[data-tag=贯穿]');
  await click('[data-tag=违禁]');
  await click('[data-tag=贯穿]');
  assert.equal((await state()).gunTags,'违禁');
  await p.fill('[data-bind=gunTags]','＃贴身 #贯穿 自定义');
  assert.equal(await p.getAttribute('[data-tag=贯穿]','aria-pressed'),'true');
  await p.fill('[data-bind=gunNotes]','夜巡｜测试效果');
  await click('.switch:has([data-bind=gunSummary]) .track');
  assert.equal((await state()).gunSummary,false);
  await tab('icon');
  await click('[data-art=gun_spectre]');
  assert.equal((await state()).gunArt,'gun_spectre');
  const [dialog] = await Promise.all([p.waitForEvent('filechooser'),click('[data-act=upload]')]);
  await dialog.setFiles(path.join(root,'assets/img/gun_shiv.webp'));
  await p.waitForFunction(()=>window.__DL__.getState().gunData);
  await tab('face');
  await click('[data-act=mode][data-mode=dlh]');
  assert(await p.isVisible('[data-top=grant]'));
  await p.waitForFunction(()=>document.querySelector('#card').width===1500);
  await click('[data-act=mode][data-mode=gun]');
  await p.waitForFunction(()=>document.querySelector('#card').width===2100);
  await click('[data-filter=gun]');
  await p.fill('#libSearch','贯穿');
  assert.equal(await p.locator('.lib-item').count(),1);
  await click('[data-act=lib-dup]');
  assert.equal(await p.locator('.lib-item').count(),3);
  const saved = await state();
  assert.equal(saved.gunNotes,'夜巡｜测试效果');
  assert(saved.gunData.startsWith('data:image/webp;base64,'));
  await click('[data-top=desk]');
  await p.reload({timeout:60000});
  await editor();
  assert.deepEqual(await state(),saved);
  for (const type of ['png','jpg']) {
    await click('.project-menu:nth-last-child(2) summary');
    const bytes=await download('[data-top='+type+']');
    if (type==='png') assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[2100,1500]);
    else assert.equal(bytes.readUInt16BE(0),0xffd8);
  }
  await click('.project-menu summary');
  const json=await download('[data-top=json-out]');
  assert.deepEqual(JSON.parse(json),saved);
  await p.fill('[data-bind=title]','临时');
  await click('.project-menu summary');
  const [input]=await Promise.all([p.waitForEvent('filechooser'),click('[data-top=json-in]')]);
  await input.setFiles({name:'test.json',mimeType:'application/json',buffer:json});
  await p.waitForFunction(()=>window.__DL__.getState().title==='测试火器');
  assert.deepEqual(await state(),saved);
  await tab('sheet');
  for (const [rows,w,h] of [[2,2210,1910],[1,2982,1138]]) {
    await p.selectOption('#sheetRows',String(rows));
    const sheet = await download('[data-act=sheet]');
    assert.deepEqual([sheet.readUInt32BE(16),sheet.readUInt32BE(20)],[w,h]);
  }
  await p.setViewportSize({width:390,height:844});
  await tab('face');
  assert(await p.locator('#panel').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await click('#views [data-view=preview]');
  assert(await p.isVisible('#card'));
  assert(await p.isHidden('[data-top=grant]'));
  await click('[data-top=desk]');
  await click('[data-do=grant]');
  await p.waitForSelector('#sheet select[name=index]');
  assert.equal(await p.locator('#sheet select[name=index] option').count(),1);
  assert(!(await p.locator('#sheet select[name=index]').innerText()).includes('测试火器'));
  assert.deepEqual(errors,[]);
  console.log('通过 20 款预设、标签、插画、筛选、模式切换、存档、工程往返、单卡与拼盘导出、窄屏及恩惠列表排除枪械');
}
run(verify).catch(error => { console.error(error); process.exitCode = 1; });

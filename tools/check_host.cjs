const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {root,url,run} = require('./browser.cjs');

run(async browser=>{
  const p = await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  let deletion = false;
  p.on('dialog',async d=>{
    if (deletion && d.type()==='confirm' && d.message().includes('船坞')) {
      deletion = false;
      return d.accept();
    }
    errors.push(d.message());
    await d.dismiss();
  });
  p.setDefaultTimeout(7500);
  const sample = {
    isNPC:true,name:'巡夜人',rank:'2',type:'标准',source:'测试',difficulty:'13',health:'5',stress:'3',
    description:'执灯巡逻。',motivation:'守夜',threshold:'6/12',attackBonus:'2',weaponName:'手杖',
    weaponRange:'近战',damageDice:'1d6',damageType:'物理',experiences:['巡查+2'],
    traits:[{name:'夜哨',desc:'反应：**标记 1 压力点**。',flavor:''}],specialTraits:[],
    imageSrc:'about:blank',imageTransform:'',imageSettings:{shape:'circle',width:'150',height:'150',hideBorder:false}
  };
  const btn = act=>p.locator('[data-host="'+act+'"]:visible').first();
  const act = key=>btn(key).click();
  const set = (k,v)=>p.fill('[data-field="'+k+'"]',v);
  const setRoster = (k,v)=>p.fill('#sheet [name="'+k+'"]',v);
  const field = k=>p.inputValue('[data-field="'+k+'"]');
  const value = k=>p.inputValue('#sheet [name="'+k+'"]');
  const stage = p.locator('.host-page form');
  const save = async ()=>{
    await stage.locator('button[type=submit]').click();
    await p.locator('#sheet').waitFor({state:'hidden'});
  };
  const upload = async data=>{
    const pick = p.waitForEvent('filechooser');
    await act('import');
    await (await pick).setFiles(data);
    await p.locator('.host-page:not(.host-loading)').waitFor();
  };
  const download = async action=>{
    const pending = p.waitForEvent('download');
    await action();
    return JSON.parse(await fs.readFile(await (await pending).path(),'utf8'));
  };
  const json = ()=>download(()=>act('export'));
  const card = p.locator('.card-proof');
  const reenter = async ()=>{
    await p.reload();
    await p.waitForSelector('.actor');
    await p.click('#roster');
  };
  const fits = async ()=>{
    const over = await p.evaluate(()=>Array.from(document.querySelectorAll(
      '#sheet,.host-page,.host-fields,.host-stage,.card-proof,.host-editor,.host-mobile,.host-shelf,.host-paper,.squad,.team-scroll,.member,.lineup-nav,.actions'
    )).filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.scrollWidth,n.clientWidth]));
    assert.deepEqual(over,[]);
  };
  await p.goto(url+'#host');
  await card.waitFor();
  assert.deepEqual(await p.locator('[data-kind-key] strong').allTextContents(),['0','0']);
  assert.equal(await p.locator('[data-host=pick]').count(),0);
  assert.equal(await field('name'),'');
  assert(await btn('stage').isDisabled());
  await upload({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from('{"name":"bad"}')});
  await p.waitForSelector('.host-notice.error');
  assert.equal(await field('name'),'');
  await upload({name:'enemy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
  assert.deepEqual(await json(),sample);
  assert.equal(await card.locator('mark').innerText(),'标记 1 压力点');
  await set('name','渡口守卫');
  await set('health','8');
  await set('difficulty','15');
  await set('attackBonus','-2');
  await set('threshold','7/14');
  await set('weaponRange','近距离');
  await act('features');
  await p.click('[data-host=append][data-array=specialTraits]');
  const special = p.locator('.edit-entry[data-array=specialTraits]');
  await special.locator('[data-sub=name]').fill('夺旗');
  await special.locator('select').selectOption('反应');
  await special.locator('[data-sub=desc]').fill('**1 压力** <img src=x onerror=alert(1)>');
  await special.locator('[data-sub=flavor]').fill('一声哨响');
  assert.equal(await card.locator('img').count(),0);
  await act('art');
  await p.setInputFiles('.art-tools input',path.join(root,'art/DLH-8.png'));
  await card.locator('img').waitFor();
  await p.fill('[data-setting=width]','174');
  await p.selectOption('[data-setting=shape]','square');
  await act('save');
  const saved = await json();
  assert.equal(saved.specialTraits[0].flavor,'一声哨响');
  assert(saved.specialTraits[0].desc.startsWith('反应：'));
  assert.equal(saved.imageSettings.width,'174');
  assert.equal(saved.imageSettings.shape,'square');
  assert(saved.imageSrc.startsWith('data:image/webp;base64,'));
  assert.equal(saved.health,'8');
  assert.deepEqual(saved.traits,sample.traits);
  await act('copy');
  assert.equal(await field('name'),'渡口守卫 副本');
  await act('new');
  assert.equal(await field('name'),'');
  assert.equal(await p.locator('[data-host=pick]').count(),2);
  await p.locator('[data-card="0"]').click();
  await p.fill('.host-quantity input','2');
  await act('stage');
  assert.equal(await value('size1'),'2');
  assert.equal(await value('e1m0'),'8');
  await setRoster('e0v0','3');
  await p.locator('.member .row-tools [data-do=edit-foe]').first().click();
  await set('health','10');
  await set('name','守卫长');
  await act('stage');
  assert.equal(await value('e0v0'),'5');
  assert.equal(await value('e1name'),'渡口守卫');
  await p.click('[data-kind-key=environment]');
  assert.equal(await p.locator('[data-host=pick]').count(),0);
  await set('name','退潮');
  await act('features');
  await p.click('[data-host=append][data-array=traits]');
  await p.locator('[data-sub=qs]').first().fill('渡口是谁留下的？');
  await act('save');
  const environment = await json();
  assert.equal(environment.isNPC,false);
  assert.equal(environment.traits[0].qs,'渡口是谁留下的？');
  await act('stage');
  assert.equal(await p.locator('.live-environments>div').count(),1);
  await p.click('[data-do=draft-undo]');
  assert.equal(await p.locator('.live-environments>div').count(),0);
  await p.click('[data-do=draft-redo]');
  await save();
  assert.equal(await p.locator('.enemy').count(),2);
  assert.equal(await p.locator('.enemy').first().locator('.amount').count(),2);
  await p.locator('.enemy .actor-name').first().click();
  assert((await p.innerText('.actor-reference')).includes('守卫长'));
  await p.keyboard.press('Escape');
  await p.click('#environment');
  assert.deepEqual(await json(),environment);
  await p.keyboard.press('Escape');
  await p.click('#gear');
  const backup = await download(()=>p.click('[data-do=backup]'));
  assert.equal(backup.table.hostCards.length,3);
  assert.equal(backup.table.enemies[0].adversary.health,'10');
  assert.equal(backup.table.environments[0].name,'退潮');
  assert.equal(await p.evaluate(t=>Campaign.validated(t).hostCards.length,backup.table),3);
  await reenter();
  await p.locator('[data-card="0"]').click();
  assert.deepEqual(await json(),saved);
  await act('lineup');
  const players = p.locator('.squad[data-side="0"]');
  const enemies = p.locator('.squad[data-side="1"]');
  const batch = key=>players.locator('[data-do="'+key+'"]').first().click();
  await batch('batch');
  await players.locator('.position input').nth(1).uncheck();
  await setRoster('delta0','3');
  await batch('subtract');
  assert.equal(await value('p0v0'),'3');
  assert.equal(await value('p1v0'),'7');
  await batch('bench-many');
  assert.equal(await value('size0'),'1');
  await p.click('[data-do=draft-undo]');
  assert.equal(await value('size0'),'4');
  await players.locator('.position strong').first().dragTo(players.locator('.member').nth(2));
  assert.equal(await value('p2name'),'示范人物1');
  await setRoster('size0','32');
  await setRoster('size1','32');
  assert.equal(await p.locator('.member').count(),64);
  await p.fill('.member-search input','守卫长');
  assert.equal(await p.locator('.member:visible').count(),1);
  await p.click('[data-do=clear-search]');
  await enemies.locator('[data-do=presets]').click();
  await setRoster('encounter','旧码头');
  await enemies.locator('[data-do=capture]').click();
  await enemies.locator('[data-do=batch]').click();
  for (const width of [1280,1024,921,920,768,390,320]) {
    await p.setViewportSize({width,height:745});
    if (width<=920) await p.click('.side-tabs [data-tab="1"]');
    await fits();
    assert.equal(await p.innerText('.side-tabs [data-tab="1"] strong'),'32');
  }
  await p.keyboard.press('Escape');
  await p.click('#roster');
  for (const width of [320,390,768,920,921,1024,1280]) {
    await p.setViewportSize({width,height:780});
    if (width<=920) {
      for (const action of ['library','editor','preview']) { await act(action); await fits(); }
    } else await fits();
  }
  await act('archmother');
  assert.equal(await p.getAttribute('html','data-patron'),'archmother');
  await p.click('[data-kind-key=environment]');
  await act('new');
  await set('name','船坞');
  await act('save');
  assert.equal((await json()).name,'船坞');
  await p.fill('.catalog-search input','船坞');
  assert.equal(await p.locator('[data-host=pick]').count(),1);
  deletion = true;
  await act('remove');
  assert(!deletion);
  assert.equal(await p.locator('[data-host=pick]').count(),1);
  assert.equal(await field('name'),'退潮');
  await upload({name:'environment.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(environment))});
  assert.deepEqual(await json(),environment);
  await act('save');
  await act('back');
  assert.equal(await p.locator('.enemy').count(),2);
  await p.click('#gear');
  await p.click('[data-do=new]');
  await p.click('#sheet [type=submit]');
  await reenter();
  assert.equal(await p.locator('[data-host=pick]').count(),2);
  await p.click('[data-kind-key=environment]');
  assert.equal(await p.locator('[data-host=pick]').count(),2);
  await act('back');
  assert(await p.isHidden('#environment'));
  await p.click('#gear');
  const restore = p.waitForEvent('filechooser');
  await p.click('[data-do=restore]');
  await (await restore).setFiles({name:'desktop.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await p.click('#sheet [type=submit]');
  await p.waitForSelector('#environment');
  await reenter();
  assert.equal(await p.locator('[data-host=pick]').count(),2);
  await p.click('[data-kind-key=environment]');
  assert.equal(await p.locator('[data-host=pick]').count(),2);
  await act('back');
  assert.equal(await p.locator('.enemy').count(),2);
  assert.deepEqual(errors,[]);
  console.log('通过主持人双主题、范例往返、特性与配图、环境与敌人上桌、保留战损、备份重载、批量与拖动、64 人和窄屏布局');
}).catch(error=>{console.error(error);process.exitCode=1});

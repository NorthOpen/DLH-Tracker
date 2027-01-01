const assert = require('node:assert/strict');
const {once}=require('node:events');
const {createRoomServer}=require('./room.cjs');
const {run,url}=require('./browser.cjs');

run(async browser=>{
  let server;
  async function start(port=0) {
    server=createRoomServer();
    server.listen(port,'127.0.0.1');
    await once(server,'listening');
    return server.address().port;
  }
  const pages=!!process.env.ROOM_PAGES;
  const port=pages?8788:await start(process.env.ROOM_FILE?8787:0);
  const site='http://127.0.0.1:'+port+'/';
  const home=!pages && process.env.ROOM_FILE?url:site;
  const shutdown=async()=>{
    if (!server) return;
    server.dropPeers();
    server.close();
    await once(server,'close');
  };
  const errors=[];
  const newPage=async (context,url)=>{
    const p=await context.newPage();
    p.setDefaultTimeout(14000);
    p.on('pageerror',e=>{console.error(e); errors.push(e.message);});
    await p.goto(url);
    return p;
  };
  const open=async p=>{
    await p.click('#gear');
    await p.click('#options [data-do=room]');
  };
  const submit=p=>p.click('#sheet button[type=submit]');
  const snap=async(p,name)=>{
    if (process.env.ROOM_SHOTS) await p.screenshot({path:'preview/room-'+name+'.png'});
  };
  const adjust=async p=>{
    await p.locator('.mine .amount').first().click();
    await p.locator('.mine .stat [data-do=less]').first().click();
    await p.keyboard.press('Escape');
  };
  const hp=(p,value)=>p.locator('.mine .amount[aria-label="生命 '+value+'"]').waitFor();
  const online=p=>p.waitForSelector('#roomBadge.connected');
  const readonly=p=>p.waitForSelector('#desk.spectator:not(.no-view) #roomBadge');
  try {
    assert.equal((await fetch(site+'tools/room.cjs')).status,404);
    assert.equal((await fetch(site+'DeadLockHeart-CharacterSheet/out/dlht.png')).status,200);
    const hc=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    const gc=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    let h=await newPage(hc,home);
    await h.waitForSelector('.actor');
    await open(h);
    await h.fill('#sheet [name=name]','渡口之夜');
    await submit(h);
    const link=()=>h.locator('.room-invite input').inputValue();
    const invite=await link();
    assert.match(invite,/#room=[0-9a-f]{64}$/);
    assert.equal(await h.evaluate(()=>{
      const t=Campaign.fresh(true);
      t.battle=true;
      t.room={key:'private'};
      t.players[0].link={id:'private'};
      t.players.push({...t.players[0],name:'private'});
      t.enemies[0].adversary.motivation='private';
      t.hostCards.push({id:'private'});
      t.environments=[{name:'码头',enemies:'private'}];
      const publicView=RoomState.project(t);
      return !JSON.stringify(publicView).includes('private') && !('values' in publicView.enemies[0]);
    }),true);
    const g=await newPage(gc,invite);
    await g.fill('#sheet [name=name]','九月');
    await snap(g,'join');
    await submit(g);
    await h.waitForSelector('[data-approve]');
    await snap(h,'host');
    for (const width of [320,390]) {
      await h.setViewportSize({width,height:720});
      assert(await h.locator('#sheet').evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1),'房间面板超出屏幕');
      await snap(h,'host-'+width);
    }
    await h.setViewportSize({width:1440,height:900});
    await h.click('[data-approve]');
    await online(g);
    await hp(g,'6/6');
    await submit(h);
    await adjust(g);
    await hp(g,'5/6');
    await h.waitForSelector('.actor[data-pos="0"] [aria-label="生命 5/6"]');
    await h.click('#heat [data-n="4"]');
    await h.click('#battle');
    await g.waitForSelector('#desk[data-heat="4"] .enemy');
    assert.equal(await g.locator('.enemy .stat').count(),0);
    await g.evaluate(()=>{
      document.querySelector('.player:not(.mine) [data-do=less]').click();
      document.querySelector('.fires [data-n="6"]').click();
    });
    await h.locator('.actor-name').first().click();
    await h.locator('#sheet input[type=file]').setInputFiles(require('node:path').resolve(__dirname,'../art/desk/background.jpg'));
    await submit(h);
    const imageLength=await h.locator('.player .photo img').first().evaluate(img=>img.src.length);
    assert(imageLength>16384,'Test must use a portrait spanning multiple chunks');
    await g.waitForFunction(length=>document.querySelector('.mine .photo img')?.src.length===length,imageLength);
    assert.equal(await h.getAttribute('#desk','data-heat'),'4');
    assert.equal(await h.locator('.player').nth(1).locator('.amount').first().getAttribute('aria-label'),'生命 7/8');
    await snap(g,'live');
    console.log('Room joined, stats shared, enemy details private');
    const other=await browser.newContext({reducedMotion:'reduce'});
    const p=await newPage(other,invite);
    await p.fill('#sheet [name=name]','北风');
    await submit(p);
    await open(h);
    await h.click('[data-approve]');
    await online(p);
    await submit(h);
    assert.equal(await p.locator('.mine').getAttribute('data-pos'),'1');
    await Promise.all([g,p].map(async page=>{
      await page.locator('.card-top').first().click();
      await page.locator('.flipped [data-do=use]').waitFor();
    }));
    await Promise.all([g,p].map(page=>page.evaluate(()=>document.querySelector('.flipped [data-do=use]')?.click())));
    await h.waitForFunction(()=>document.querySelectorAll('.hand-slot').length===2);
    await p.waitForFunction(()=>document.querySelectorAll('.hand-slot').length===2);
    assert.equal(await h.locator('.hand-slot strong').first().innerText(),'×2');
    await h.click('#roster');
    await h.locator('[data-host=lineup]:visible').first().click();
    await h.locator('.squad[data-side="0"] [data-do=later]').first().click();
    await submit(h);
    await g.waitForSelector('.mine[data-pos="1"]');
    await hp(g,'5/6');
    assert(await g.locator('.mine .photo img').evaluate(img=>img.src.length>16384));
    await h.close();
    await readonly(g);
    await snap(g,'paused');
    await g.reload();
    await readonly(g);
    await hp(g,'5/6');
    await g.evaluate(()=>document.querySelector('.mine [data-do=less]').click());
    await hp(g,'5/6');
    h=await newPage(hc,home);
    await Promise.all([online(g),online(p)]);
    await open(h);
    assert.equal(await link(),invite);
    await submit(h);
    await hp(g,'5/6');
    if (!pages) {
      await shutdown();
      await readonly(g);
      await start(port);
      await online(g);
    } else {
      await g.reload();
      await online(g);
    }
    await adjust(g);
    await hp(g,'4/6');
    assert(!(await g.evaluate(async()=>(await indexedDB.databases()).some(db=>db.name==='deadlock-heart'))));
    console.log('Boon, seat reorder, offline cache, host return and reconnect passed');
    const extra=await browser.newContext({reducedMotion:'reduce',viewport:{width:1280,height:800}});
    const c=await newPage(extra,invite);
    await c.fill('#sheet [name=name]','新客');
    await c.click('.room-studio');
    const sheet=c.frameLocator('#characterStudio iframe');
    await sheet.locator('input[name=name]').fill('灯塔');
    await sheet.locator('input[name=name]').press('Tab');
    const frame=await (await c.locator('#characterStudio iframe').elementHandle()).contentFrame();
    await frame.waitForFunction(()=>JSON.parse(localStorage.getItem('dh_character_'+localStorage.getItem('dh_active_character_id')))?.name==='灯塔');
    await c.click('#leaveStudio');
    await c.check('#sheet [name=bring]');
    await submit(c);
    await open(h);
    await h.click('[data-approve]');
    await online(c);
    await submit(h);
    assert.equal(await c.locator('.mine .actor-name b').textContent(),'灯塔');
    await adjust(c);
    await frame.waitForFunction(()=>JSON.parse(localStorage.getItem('dh_character_'+localStorage.getItem('dh_active_character_id')))?.hp[0]);
    await c.click('#characters');
    await sheet.locator('[title="增加希望上限"]').first().click();
    await c.click('#leaveStudio');
    await h.locator('.actor').filter({hasText:'灯塔'}).locator('[aria-label^="希望 "][aria-label$="/7"]').waitFor();
    await c.reload();
    await online(c);
    await adjust(c);
    try {
      await c.waitForFunction(()=>JSON.parse(localStorage.getItem('dh_character_'+localStorage.getItem('dh_active_character_id')))?.hp[1]);
    } catch (error) {
      console.log(await c.evaluate(()=>{
        const s=JSON.parse(localStorage.getItem('dh_character_'+localStorage.getItem('dh_active_character_id')));
        const link=JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('dlht.seat.'))))?.link;
        return {hp:s.hp,hope:s.hopeMax,last:link?.last,view:[...document.querySelectorAll('.mine .amount')].map(n=>n.textContent),status:document.querySelector('#toast').textContent};
      }));
      throw error;
    }
    console.log('Guest sheet import, two-way sync and reloaded binding passed');
    await open(h);
    const download=h.waitForEvent('download');
    h.once('dialog',d=>d.accept());
    await h.click('[data-do=room-backup]');
    const backup=await (await download).path();
    const copy=JSON.parse(await require('node:fs/promises').readFile(backup,'utf8'));
    assert.equal(copy.table.room.members.length,3);
    assert.equal(copy.format,'DLH-ROOM-1');
    h.once('dialog',d=>d.accept());
    await h.click('#sheet [data-do=remove]');
    await readonly(g);
    await h.click('#gear');
    const chooser=h.waitForEvent('filechooser');
    await h.click('#options [data-do=restore]');
    await (await chooser).setFiles({name:'room.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(copy))});
    await submit(h);
    await Promise.all([online(g),online(p),online(c)]);
    await open(h);
    assert.equal(await link(),invite);
    console.log('Private backup restored the same room and all seats');
    await h.waitForSelector('[data-revoke]');
    h.once('dialog',d=>d.accept());
    await h.locator('[data-revoke]').first().click();
    await g.waitForSelector('#desk.no-view');
    assert.deepEqual(errors,[]);
  } finally {
    await shutdown();
  }
}).catch(error=>{console.error(error); process.exitCode=1;});

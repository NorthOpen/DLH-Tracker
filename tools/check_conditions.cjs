const assert = require('node:assert/strict');
const {url,run} = require('./browser.cjs');

run(async browser=>{
  const p = await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.goto(url);
  await p.waitForSelector('.actor');
  const player=p.locator('.player[data-pos="0"]'), enemy=p.locator('.enemy');
  const bar=actor=>actor.locator('.condition-bar');
  const edit=async actor=>{
    await actor.hover();
    await actor.locator('.combat-seal,.condition-bar').first().click();
    await p.waitForSelector('#sheet[open] .condition-options');
  };
  const mark=name=>p.locator('.condition-options [data-mark="'+name+'"]').click();
  const state=name=>p.click('.combat-options [data-state="'+name+'"]');
  const apply=()=>p.click('#sheet .primary');
  const all=['震慑','沉默','迟缓','隐形','隐藏','束缚','脆弱'];
  await edit(player);
  assert.deepEqual(await p.locator('.condition-options b').allInnerTexts(),all);
  assert(await p.isDisabled('.clear-marks'));
  for (const name of all) {
    await mark(name);
    assert.equal(await p.innerText('.condition-rule.reading h3'),name);
  }
  assert.match(await p.innerText('.condition-rule.reading p'),/优势/);
  assert.equal(await p.locator('.condition-options [aria-pressed=true] .effect-shield').count(),7);
  await apply();
  assert.equal(await bar(player).getAttribute('data-count'),'7');
  await p.click('#battle');
  await edit(enemy);
  await mark('隐藏');
  assert.match(await p.innerText('.condition-rule.reading p'),/劣势/);
  await mark('束缚');
  await apply();
  assert(await p.isDisabled('.range-bracket[data-cell="0"]'));
  await bar(enemy).locator('[data-mark=隐藏]').click();
  assert.equal(await p.innerText('.condition-rule.reading h3'),'隐藏');
  await p.keyboard.press('Escape');
  let compact = false;
  for (const [width,height] of [[320,568],[390,844],[852,393],[1080,620],[1920,1080],[1366,768]]) {
    await p.setViewportSize({width,height});
    const shown=await bar(player).locator('span.effect-shield:visible').count();
    const extra=await bar(player).locator('strong.effect-shield:visible').allInnerTexts();
    assert.equal(await bar(player).locator('span.effect-shield:visible').first().getAttribute('data-mark'),'束缚');
    assert.deepEqual(extra,shown<7 ? ['+'+(7-shown)] : []);
    if (shown<7) compact=true;
    assert(await p.locator('.actor').evaluateAll(cards=>cards.every(card=>{
      const box=s=>card.querySelector(s).getBoundingClientRect();
      const button=box('.condition-bar'), hit=box('.portrait-hit'), center=hit.top+hit.height/2;
      return button.top>=box('.range-flag').bottom && button.bottom<=box('.stats').top &&
        button.width<hit.width && (button.top>center || button.bottom<center);
    })),'标记遮挡距离、拖动或资源 '+width+'×'+height);
  }
  assert(compact,'窄卡应归并超出的盾标');
  await enemy.locator('.portrait-hit').click();
  assert.equal(await player.getAttribute('data-distance'),'近战范围');
  await enemy.locator('.range-flag').press('Enter');
  assert(await p.isHidden('.cell-strip'));
  const area=await player.boundingBox();
  await p.mouse.move(area.x+area.width/2,area.y+area.height/2);
  await p.mouse.down();
  await p.mouse.move(area.x-35,area.y+30,{steps:4});
  assert.equal(await p.locator('.drag-card').count(),0);
  await p.mouse.up();
  assert.equal(await player.getAttribute('data-cell'),'0');
  await enemy.locator('.amount').first().click();
  await enemy.locator('[data-do=less]').first().click();
  assert.equal(await enemy.locator('.amount').first().getAttribute('aria-label'),'生命 7/8');
  await p.keyboard.press('Escape');
  await p.reload();
  await p.waitForSelector('.enemy.restrained');
  assert.equal(await bar(player).getAttribute('data-count'),'7');
  await edit(enemy);
  await p.click('.clear-marks');
  await p.keyboard.press('Escape');
  assert.equal(await bar(enemy).getAttribute('data-count'),'2');
  await edit(enemy);
  await p.click('.clear-marks');
  await apply();
  assert.equal(await bar(enemy).getAttribute('data-count'),'0');
  assert(await p.isEnabled('.range-bracket[data-cell="0"]'));
  await p.click('.range-bracket[data-cell="0"]');
  await p.click('.cell-target[data-cell="1"]');
  assert.equal(await enemy.getAttribute('data-cell'),'1');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  assert.equal(await bar(enemy).getAttribute('data-count'),'2');
  await edit(enemy);
  await state('昏迷');
  assert.match(await p.innerText('.condition-rule.reading p'),/不会成为攻击目标/);
  assert.equal(await p.getAttribute('.state-preview','data-combat'),'昏迷');
  await p.click('.clear-marks');
  await apply();
  const status=actor=>actor.getAttribute('data-combat');
  assert.equal(await status(enemy),'昏迷');
  assert.equal(await bar(enemy).count(),0);
  await edit(player);
  await state('死亡');
  await apply();
  assert.equal(await status(player),'死亡');
  assert.equal(await bar(player).getAttribute('data-count'),'7');
  for (const [width,height] of [[390,844],[852,393],[1080,620],[1366,768]]) {
    await p.setViewportSize({width,height});
    const seal=await player.locator('.combat-seal').boundingBox(), marks=await bar(player).boundingBox();
    assert(marks.y+marks.height<=seal.y || seal.y+seal.height<=marks.y,'盾标遮挡战斗状态 '+width+'×'+height);
  }
  const colors=actor=>actor.evaluate(card=>[
    getComputedStyle(card.querySelector('.paper')).color,
    getComputedStyle(card.querySelector('.combat-seal b')).color,
    getComputedStyle(card.querySelector('.photo'),'::after').backgroundImage
  ]);
  const warm=await colors(enemy), dead=await colors(player);
  await p.click('[data-pick-patron=archmother]');
  const cool=await colors(enemy);
  assert(cool.every((v,i)=>v!==warm[i]),'主题切换应同步改变昏迷边框、印记和立绘');
  assert.deepEqual(await colors(player),dead);
  await edit(enemy);
  assert.equal(await p.locator('.state-preview .paper').evaluate(e=>getComputedStyle(e).color),cool[0]);
  await p.keyboard.press('Escape');
  await p.reload();
  await p.waitForSelector('.enemy[data-combat="昏迷"]');
  assert.equal(await status(player),'死亡');
  assert(await p.isDisabled('.range-bracket[data-cell="0"]'));
  await enemy.locator('.range-flag').click();
  assert(await p.isHidden('.cell-strip'));
  await edit(enemy);
  await p.click('[data-wake=heal]');
  await apply();
  assert.equal(await status(enemy),null);
  assert.equal(await enemy.locator('.amount').first().getAttribute('aria-label'),'生命 8/8');
  await p.keyboard.press('Control+z');
  assert.equal(await status(enemy),'昏迷');
  const mates=p.locator('.player');
  for (let i=1;i<=2;i++) {
    await edit(mates.nth(i));
    await state('昏迷');
    await apply();
  }
  await edit(mates.nth(1));
  await p.click('[data-wake=rest]');
  await apply();
  assert.equal(await p.locator('.player[data-combat="昏迷"]').count(),0);
  assert.equal(await status(enemy),'昏迷');
  assert.equal(await status(player),'死亡');
  await enemy.locator('.amount').first().click();
  await enemy.locator('[data-do=more]').first().click();
  assert.equal(await status(enemy),null);
  assert(await p.evaluate(()=>{
    const t=Campaign.fresh();
    Campaign.validated(t);
    t.players[0].conditions=['隐藏','隐形'];
    t.enemies[0].conditions=['脆弱'];
    t.players[0].combatState='死亡';
    Campaign.validated(JSON.parse(JSON.stringify(t)));
    for (const v of [null,['昏迷'],'隐藏','constructor','']) {
      t.enemies[0].combatState=v;
      try { Campaign.validated(t); return false; } catch {}
    }
    delete t.enemies[0].combatState;
    for (const marks of ['束缚',null,['束缚','束缚'],['未知状态'],['constructor'],[['隐藏']]]) {
      t.players[0].conditions=marks;
      try { Campaign.validated(t); return false; } catch {}
    }
    return true;
  }));
  assert.deepEqual(errors,[]);
  console.log('通过七种持续效应、双主题、昏迷与死亡、治疗、长休、站位、撤销和备份校验');
}).catch(error=>{console.error(error);process.exitCode=1;});

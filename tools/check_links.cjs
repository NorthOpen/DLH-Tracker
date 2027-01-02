// 通过真实的桌面、嵌入车卡器和离线存储验证绑定。测试中只使用临时浏览器上下文。
const assert = require('node:assert/strict');
const {url, run} = require('./browser.cjs');

async function verify(browser, mobile) {
  const context = await browser.newContext({
    offline:true, hasTouch:mobile, isMobile:mobile,
    viewport:mobile ? {width:390,height:844} : {width:1366,height:820},
    reducedMotion:'reduce'
  });
  context.setDefaultTimeout(16000);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => {
    errors.push(dialog.message());
    await dialog.dismiss();
  });
  const studio = page.locator('#characterStudio iframe');
  const sheet = page.frameLocator('#characterStudio iframe');
  const frame = async () => (await studio.elementHandle()).contentFrame();
  const disk = async id => (await frame()).evaluate(key => JSON.parse(localStorage.getItem('dh_character_' + key)),id);
  const dialog = page.locator('#sheet');
  const host = page.locator('#roster');
  const row = i => dialog.locator('.squad[data-side="0"] .member').nth(i);
  const player = i => page.locator('.actor.player').nth(i);
  const synced = i => player(i).locator('.link-status[title^="已连接"]').waitFor();
  const press = locator => mobile ? locator.tap() : locator.click();
  const save = async () => {
    await press(dialog.locator('button.primary'));
    await dialog.waitFor({state:'hidden'});
  };
  const reload = async () => {
    await page.reload();
    await player(0).waitFor();
    await page.locator('#characters').waitFor();
  };
  const bind = async (i,id,disabledId) => {
    await press(row(i).locator('.connect-row input'));
    const select = row(i).locator('.connect-row select');
    await select.locator('option').nth(2).waitFor({state:'attached'});
    if (disabledId) assert(await select.locator('option[value="' + disabledId + '"]').isDisabled());
    await select.selectOption(id);
    await row(i).locator('.connect-row span[title]').waitFor();
    assert(await row(i).locator('.connect-row input').isChecked());
  };
  const adjust = async (i,stat,action='less') => {
    const track = player(i).locator('.stat').nth(stat);
    await press(track.locator('.amount'));
    assert(await track.locator('.adjust-tools').evaluate(tools => {
      const box = tools.getBoundingClientRect();
      return [...tools.closest('.stats').querySelectorAll('.amount')].every(node =>
        node.getBoundingClientRect().top >= box.bottom - 1);
    }), '快速增减面板遮挡了资源槽');
    await press(track.locator('.adjust-tools [data-do="' + action + '"]'));
    await page.keyboard.press('Escape');
  };
  const amount = (i,stat) => player(i).locator('.amount').nth(stat).getAttribute('aria-label');
  const noArmory = async () => assert.equal(await page.locator('#desk [data-do=arm],#desk .desk-socket,#sheet .armory').count(),0);

  try {
    await page.goto(url);
    await player(0).waitFor();
    await noArmory();
    const [mainGun,backupGun] = await page.evaluate(() => {
      const {guns,weapon} = window.DeskCards;
      return guns.slice(0,2).map(weapon);
    });
    await press(page.locator('#characters'));
    const name = sheet.locator('input[name=name]');
    await name.fill('白渡');
    await name.press('Tab');
    const initial = await frame();
    await initial.waitForFunction(() => {
      const id = localStorage.getItem('dh_active_character_id');
      return id && JSON.parse(localStorage.getItem('dh_character_' + id))?.name === '白渡';
    });
    // 用车卡器刚生成的真实 V5 存档构造第二位人物，保留不同的属性与原有武器。
    const [a,b] = await initial.evaluate(([primary,reserve]) => {
      const list = JSON.parse(localStorage.getItem('dh_character_list'));
      const a = list.activeCharacterId;
      const b = '2b82d974-34b4-4ed7-ad72-0d935c7c1a7c';
      const first = JSON.parse(localStorage.getItem('dh_character_' + a));
      const other = structuredClone(first);
      first.equipment.weaponSlots.primary = primary;
      localStorage.setItem('dh_character_' + a,JSON.stringify(first));
      Object.assign(other,{name:'黑桥',characterBackground:'保留原有背景',hpMax:7,armorMax:3,stressMax:6,hope:3});
      other.experience=['旧港领航员','街头医生','未定经历'];
      other.experienceValues=['+3','2',''];
      for (const key of ['experienceValues.0','experienceValues.1']) other.modifierState.targetStates[key]={autoCalculation:false};
      for (const key of ['hpMax','armorMax','stressMax']) other.modifierState.targetStates[key] = {autoCalculation:false};
      other.hp[0] = true;
      other.equipment.weaponSlots.secondary.name = '旧副武器';
      other.equipment.weaponSlots.inventory[1] = reserve;
      list.characters.push({...list.characters[0],id:b,saveName:'远征',order:1});
      localStorage.setItem('dh_character_' + b,JSON.stringify(other));
      localStorage.setItem('dh_character_list',JSON.stringify(list));
      return [a,b];
    },[mainGun,backupGun]);
    await reload();
    assert.equal(await studio.getAttribute('src'),null);
    await press(host);
    await press(page.locator('[data-host=lineup]:visible').first());
    await bind(0,b);
    assert(await page.locator('#characterStudio').isHidden());
    await dialog.locator('[name=p0v0]').fill('1');
    await press(dialog.locator('.cancel'));
    assert.equal(await page.locator('.link-status').count(),0);
    assert.equal((await disk(b)).hp.filter(Boolean).length,1);

    // 同一个存档不可重复绑定。调序后同时改资源与上限，确认变更仍归到正确人物。
    await press(host);
    await press(page.locator('[data-host=lineup]:visible').first());
    await bind(0,a);
    await bind(1,b,a);
    await press(row(0).locator('[data-do=later]'));
    assert.equal(await dialog.locator('[name=p0name]').inputValue(),'黑桥');
    assert.equal(await dialog.locator('[name=p1name]').inputValue(),'白渡');
    for (const [key,value] of Object.entries({m0:8,v0:7,m1:3,v1:2,v2:1,v3:4}))
      await dialog.locator('[name=p1' + key + ']').fill(String(value));
    await save();
    await Promise.all([synced(0),synced(1)]);
    assert.equal(await amount(0,0),'生命 6/7');
    assert.equal(await amount(1,0),'生命 7/8');
    const active = await disk(a);
    assert.deepEqual([active.hpMax,active.armorMax,active.hp.filter(Boolean).length,active.armorBoxes.filter(Boolean).length,
      active.stress.filter(Boolean).length,active.hope],[8,3,1,1,1,4]);

    await press(page.locator('#gear'));
    await press(page.locator('[data-do=toggle-dice]'));
    await press(page.locator('#gear'));
    await press(page.locator('#rollDice'));
    await page.selectOption('[name=roller]','0');
    await press(page.locator('.roll-exp label').first());
    assert(await page.locator('[name=experience]').last().isDisabled());
    assert.match(await page.innerText('.roll-submit'),/\+3/);
    await press(page.locator('.roll-submit'));
    await press(page.locator('[data-mode=low]'));
    await press(page.locator('[data-force=fear]'));
    assert.equal((await disk(b)).hope,3);
    await press(page.locator('[data-do=confirm]'));
    await synced(0);
    assert.equal((await disk(b)).hope,2);
    assert.equal((await disk(a)).hope,4);
    assert.equal(await page.textContent('.fear-head strong'),'1');
    await page.keyboard.press('Control+z');
    await synced(0);
    assert.equal((await disk(b)).hope,3);
    assert.equal(await page.textContent('.fear-head strong'),'0');

    await adjust(0,0);
    await synced(0);
    assert.equal((await disk(b)).hp.filter(Boolean).length,2);
    assert.equal((await disk(a)).hp.filter(Boolean).length,1);
    await page.keyboard.press('Control+z');
    await synced(0);
    assert.equal(await amount(0,0),'生命 6/7');
    assert.equal((await disk(b)).hp.filter(Boolean).length,1);
    await adjust(0,1);
    await adjust(1,2,'more');
    await adjust(1,3);
    await Promise.all([synced(0),synced(1)]);
    assert.equal((await disk(b)).armorBoxes.filter(Boolean).length,1);
    assert.equal((await disk(a)).stress.filter(Boolean).length,2);
    assert.equal((await disk(a)).hope,3);

    await noArmory();
    const inactive = await disk(b);
    assert.equal(inactive.equipment.weaponSlots.inventory[1].name,backupGun.name);
    assert.equal(inactive.equipment.weaponSlots.secondary.name,'旧副武器');
    assert.equal(inactive.characterBackground,'保留原有背景');
    assert.equal((await disk(a)).equipment.weaponSlots.primary.name,mainGun.name);

    // 查看当前档的武器大图，再从人物卡修改上限，关闭时同步回桌面。
    await press(page.locator('#characters'));
    assert.equal(await name.inputValue(),'白渡');
    const gun = sheet.locator('button[data-arm]').filter({hasText:mainGun.name}).first();
    if (mobile) await gun.tap();
    else await gun.hover();
    const preview = sheet.locator(mobile ? '.dlh-detail img' : '.dlh-hover img').first();
    await preview.waitFor();
    assert.equal(await preview.getAttribute('alt'),mainGun.name);
    assert.equal(await preview.evaluate(async node => { await node.decode(); return node.naturalWidth; }),2100);
    if (mobile) await sheet.locator('.dlh-detail').getByText('返回',{exact:true}).tap();
    await press(sheet.locator('[title="增加希望上限"]').first());
    await (await frame()).waitForFunction(id => JSON.parse(localStorage.getItem('dh_character_' + id)).hopeMax === 7,a);
    await press(page.locator('#leaveStudio'));
    await player(1).locator('[aria-label="希望 3/7"]').waitFor();

    // 重载后直接点桌面资源，验证无须先打开车卡器，且两份存档与武器仍对应各自玩家。
    await reload();
    await Promise.all([synced(0),synced(1)]);
    assert.equal(await amount(1,3),'希望 3/7');
    await adjust(0,0);
    await synced(0);
    assert.equal((await disk(b)).hp.filter(Boolean).length,2);
    await noArmory();
    assert.equal((await disk(b)).equipment.weaponSlots.inventory[1].name,backupGun.name);
    assert.equal((await disk(a)).equipment.weaponSlots.primary.name,mainGun.name);

    // 在临时上下文中模拟非当前存档暂不可读。失败要可见，恢复后只重发该人物的变更。
    const original = await (await frame()).evaluate(id => {
      const key = 'dh_character_' + id;
      const raw = localStorage.getItem(key);
      localStorage.removeItem(key);
      return raw;
    }, b);
    await adjust(0,0);
    const retry = player(0).locator('.link-status.failed');
    await retry.waitFor();
    assert.equal((await disk(a)).hp.filter(Boolean).length,1);
    await (await frame()).evaluate(([id,raw]) => localStorage.setItem('dh_character_' + id,raw), [b,original]);
    await press(retry);
    await synced(0);
    assert.equal((await disk(b)).hp.filter(Boolean).length,3);
    await page.keyboard.press('Control+z');
    await synced(0);
    assert.equal((await disk(b)).hp.filter(Boolean).length,2);

    await press(host);
    await press(page.locator('[data-host=lineup]:visible').first());
    await press(row(0).locator('.connect-row input'));
    await save();
    assert.equal(await player(0).locator('.link-status').count(),0);
    await adjust(0,0);
    await adjust(1,0);
    await synced(1);
    assert.equal(await amount(0,0),'生命 4/7');
    assert.equal((await disk(b)).hp.filter(Boolean).length,2);
    assert.equal((await disk(a)).hp.filter(Boolean).length,2);
    await reload();
    assert.equal(await player(0).locator('.link-status').count(),0);
    await synced(1);
    assert.equal(await amount(0,0),'生命 4/7');
    assert.deepEqual(errors,[]);
    console.log((mobile ? '手机' : '桌面') + '通过 · 绑定、取消、防重、换位、资源、无覆盖、撤销、移除镶嵌入口、装备保留及完整卡面、回读、重载、失败重试、解绑');
  } finally {
    await context.close();
  }
}

run(async browser => {
  await verify(browser,false);
  await verify(browser,true);
}).catch(error => { console.error(error); process.exitCode = 1; });

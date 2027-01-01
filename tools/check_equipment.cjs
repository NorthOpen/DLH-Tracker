const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {root, url, run} = require('./browser.cjs');

async function check(browser, width, touch) {
  const context = await browser.newContext({
    viewport:{width,height:820}, offline:true, hasTouch:touch,
    reducedMotion:touch ? 'reduce' : 'no-preference'
  });
  context.setDefaultTimeout(12000);
  const desk = await context.newPage();
  const errors = [];
  desk.on('pageerror', e => errors.push(e.message));
  desk.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  const sheet = desk.frameLocator('#characterStudio iframe');
  const find = selector => sheet.locator(selector);
  const button = name => sheet.getByRole('button',{name,exact:true});
  const choose = locator => touch ? locator.tap() : locator.click();
  const shot = async name => {
    if (!process.env.DLHT_EQUIPMENT_PREVIEW_DIR) return;
    await desk.screenshot({path:path.join(process.env.DLHT_EQUIPMENT_PREVIEW_DIR,name+'-'+width+'.png')});
  };
  const checkFit = async locator => {
    const dims = await locator.evaluate(n => {
      const box = n.getBoundingClientRect();
      return [Math.round(box.left), Math.round(box.right), n.ownerDocument.documentElement.clientWidth,
        n.clientWidth,n.scrollWidth];
    });
    assert(dims[0]>=0 && dims[1]<=dims[2]+1 && dims[3]+1>=dims[4], '布局超出边界 '+dims.join('/'));
  };
  const preview = async (locator, kind) => {
    if (touch) await locator.tap();
    else await locator.hover();
    const detail = find(touch ? 'dialog.dlh-detail[open]' : '.dlh-hover');
    const size = await detail.locator('img').evaluate(async img => {
      await img.decode();
      return [img.naturalWidth,img.naturalHeight];
    });
    assert.deepEqual(size, kind==='gun' ? [2100,1500] : [1500,2100]);
    await checkFit(detail);
    if (!touch) {
      await detail.evaluate(async el => {
        for (let i=0; i<90; i++) {
          if (getComputedStyle(el).opacity==='1') return;
          await new Promise(requestAnimationFrame);
        }
        throw Error('卡面没有完成淡入');
      });
      const box = await detail.boundingBox(), slot = await locator.boundingBox();
      const screen = desk.viewportSize();
      assert(box.x>=0 && box.y>=0 && box.x+box.width<=screen.width && box.y+box.height<=screen.height,
        '预览应在桌面可视范围内');
      assert(box.x+box.width<=slot.x || box.x>=slot.x+slot.width ||
        box.y+box.height<=slot.y || box.y>=slot.y+slot.height, '预览不能遮住当前卡位');
      assert(box.width <= (kind==='gun' ? 560 : 375) && box.height < screen.height*.61);
      assert(Math.abs(box.width/box.height-size[0]/size[1])<.01);
      assert(await detail.evaluate(el => getComputedStyle(el).pointerEvents==='none'));
    }
    await shot(kind);
    if (touch) await choose(detail.getByRole('button',{name:'返回'}));
    else if (kind==='domain-narrow') await desk.keyboard.press('Escape');
    else await desk.mouse.move(6,6);
    await detail.waitFor({state:'hidden'});
  };
  try {
    await desk.goto(url);
    const original = await desk.evaluate(() => {
      const {guns,weapon} = window.DeskCards;
      return guns.map(c => ({id:c.id, group:c.gunGroup, slot:weapon(c)}));
    });
    assert.equal(original.length,20);
    assert.equal(new Set(original.map(c => c.id)).size,20);
    assert(original.every(c => c.id.startsWith('gun_') && !c.id.includes('undefined')));
    const groups = Array.from(new Set(original.map(c=>c.group)));
    assert.equal(groups.length,5);
    await choose(desk.locator('#characters'));
    await find('input[name=name]').fill('试装员');
    if (process.env.DLHT_TRY_EQUIPMENT) {
      await find('html').evaluate((node, css) => {
        const style = node.ownerDocument.createElement('style');
        style.textContent=css;
        node.ownerDocument.head.append(style);
      },await fs.readFile(path.join(root,'src/sheet/equipment.css'),'utf8'));
    }
    await choose(sheet.getByText('选择武器',{exact:true}).first());
    const search = find('[aria-label="搜索武器"]');
    const shelf = find('.dlh-shelf');
    if (touch) {
      await search.fill('阔剑');
      await choose(find('.dlh-open'));
      await choose(button('返回武器列表'));
      assert.equal(await search.inputValue(),'阔剑');
      await choose(find('.dlh-open'));
    }
    await find('.dlh-groups button').first().waitFor();
    await checkFit(shelf);
    if (!touch) assert(await shelf.evaluate(el=>{
      const list = el.parentElement.querySelector(':scope > .relative');
      return list && list.getBoundingClientRect().right < el.getBoundingClientRect().left;
    }), '枪械卡需独立附在武器窗口右侧');
    assert.equal(await find('.dlh-groups button').count(),5);
    assert.equal(await search.evaluate(el=>!!el.closest('[inert]')),touch);
    const focused = find('.dlh-plate[data-active=true]');
    const settled = async card => {
      await focused.locator('[data-face="'+card.id+'"]').waitFor();
      await focused.evaluate(async el=>{
        for (let n=0;n<90;n++) {
          if (parseFloat(el.style.getPropertyValue('--angle'))===0) return;
          await new Promise(requestAnimationFrame);
        }
        throw Error('滚筒未停在正面');
      });
      assert.equal(await find('.dlh-equip strong').innerText(),card.slot.name);
    };
    for (const group of groups) {
      await choose(button(group));
      const cards = original.filter(c=>c.group===group);
      assert.equal(await find('.dlh-quick button').count(),cards.length);
      await settled(cards[0]);
      await choose(button('上一张枪械卡'));
      await settled(cards.at(-1));
      await choose(button('下一张枪械卡'));
      await settled(cards[0]);
    }
    await choose(button(groups[0]));
    const chosen = original[1];
    await choose(find('.dlh-quick button').nth(1));
    await settled(chosen);
    await choose(button(groups[1]));
    await choose(button(groups[0]));
    await settled(chosen);
    const stage = find('.dlh-stage');
    if (touch) {
      const session = await context.newCDPSession(desk);
      const swipe = async (direction,horizontal=false) => {
        const box = await focused.boundingBox();
        const x = box.x + box.width/2;
        const y = box.y + box.height/2;
        const finger = (type,delta) => session.send('Input.dispatchTouchEvent',{
          type,touchPoints:type==='touchEnd'?[]:[horizontal?{x:x+delta,y}:{x,y:y+delta}]
        });
        await finger('touchStart',0);
        for (let i=1;i<=8;i++) await finger('touchMove',direction*box.height*i/16);
        await finger('touchEnd',0);
      };
      await swipe(-1);
      await settled(original[2]);
      await swipe(1);
      await settled(chosen);
      await swipe(1,true);
      assert.equal(await focused.locator('.card-turn').getAttribute('data-reversed'),'true');
      await choose(focused);
      assert.equal(await focused.locator('.card-turn').getAttribute('data-reversed'),'false');
      await settled(chosen);
      assert.equal(await find('dialog.dlh-detail[open]').count(),0);
      await session.detach();
    } else {
      await stage.hover();
      await desk.mouse.wheel(0,110);
      await settled(original[2]);
      await stage.press('ArrowUp');
      await settled(chosen);
      const rect = await focused.boundingBox();
      await desk.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
      await desk.mouse.down();
      await desk.mouse.move(rect.x+rect.width/2,rect.y+rect.height*.9,{steps:6});
      await desk.mouse.up();
      await settled(original[0]);
      await choose(button('下一张枪械卡'));
      await settled(chosen);
    }
    await focused.locator('.card-turn > .dlh-face img').waitFor();
    const depth = await find('.dlh-plate:not([aria-hidden=true])').evaluateAll(items => items.map(n => {
      const matrix = new DOMMatrix(getComputedStyle(n).transform);
      return [matrix.m41,matrix.m42,matrix.m43];
    }));
    assert.equal(depth.length,3);
    assert(depth.every(v=>Math.abs(v[0])<1));
    assert(depth[0][1]<-40 && depth[2][1]>40 && Math.abs(depth[1][1])<1);
    assert(depth[0][2]<-40 && depth[2][2]<-40 && Math.abs(depth[1][2])<1);
    await desk.mouse.move(1,1);
    await find('.dlh-plate .card-turn > .dlh-face img').nth(3).waitFor();
    assert.equal(await shelf.evaluate(n=>getComputedStyle(n).boxShadow),'none');
    await shot('arsenal');
    if (!touch) {
      const rect = await focused.boundingBox();
      const pose = focused.locator('.card-pose');
      const turn = focused.locator('.card-turn');
      const move = fraction => desk.mouse.move(rect.x+rect.width*fraction,rect.y+rect.height*.52,{steps:8});
      await move(.8);
      assert(await pose.evaluate(n=>parseFloat(n.style.getPropertyValue('--ry')) > 0));
      await desk.mouse.down();
      await move(.2);
      await desk.mouse.up();
      assert.equal(await turn.getAttribute('data-reversed'),'true');
      await turn.locator('.preview-back img').evaluate(img=>img.decode());
      await stage.press('ArrowRight');
      assert.equal(await turn.getAttribute('data-reversed'),'false');
      await settled(chosen);
    }
    await choose(focused);
    await find('dialog.dlh-detail img').waitFor();
    if (touch) await choose(button('返回'));
    else await desk.keyboard.press('Escape');
    await find('dialog.dlh-detail').waitFor({state:'hidden'});
    await choose(button('装入武器栏'));
    const arm = find('[data-arm="'+chosen.id+'"]');
    await arm.waitFor();
    if (!touch) {
      await desk.mouse.move(6,6);
      await arm.evaluate(el => {
        el.dispatchEvent(new PointerEvent('pointerover',{pointerType:'mouse',bubbles:true}));
        el.dispatchEvent(new PointerEvent('pointerout',{pointerType:'mouse',bubbles:true}));
      });
      await arm.evaluate(() => new Promise(done=>setTimeout(done,160)));
      assert.equal(await find('.dlh-hover').count(),0,'快速经过不应触发悬停预览');
    }
    await preview(arm,'gun');
    await choose(sheet.getByRole('tab',{name:'卡组与成长'}));
    const slots = find('[role=tabpanel][data-state=active] .grid-cols-4 > div > .group.h-16');
    await choose(slots.nth(5));
    const titles = find('#cardSelectionScrollable .group h3.text-white');
    const titleColor = () => titles.first().evaluate(el => {
      const css = getComputedStyle(el);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.fillStyle = css.color;
      ctx.fillRect(0,0,1,1);
      const [r,g,b] = ctx.getImageData(0,0,1,1).data;
      return {r,g,b,size:parseFloat(css.fontSize)};
    });
    const gold = await titleColor();
    assert(gold.r>230 && gold.g>180 && gold.b<160 && gold.size>=19,'隐王插画标题应为亮金色');
    if (touch) {
      await checkFit(find('.dlh-sections'));
      assert(await titles.first().evaluate(el=>el.closest('.group').clientWidth>=innerWidth*.8));
      const kinds = find('select.dlh-kind');
      await kinds.selectOption({label:'职业'});
      await kinds.selectOption({label:'领域'});
    } else {
      await desk.keyboard.press('Escape');
      await titles.first().waitFor({state:'hidden'});
      await desk.click('#leaveStudio');
      await desk.click('[data-pick-patron=archmother]');
      await desk.click('#characters');
      await find('html[data-patron=archmother]').waitFor();
      await choose(slots.nth(5));
      const cyan = await titleColor();
      assert(cyan.g>205 && cyan.b>205 && cyan.r<200 && cyan.size>=19,'源母插画标题应为亮青色');
      const frame = await desk.locator('#characterStudio iframe').boundingBox();
      assert(frame.x===0 && frame.y===0,'选卡时不应滚动外层桌面');
    }
    await choose(button('异锁领域卡'));
    const grid = find('.dlh-domains');
    await checkFit(grid);
    assert.equal(await grid.locator('.dlh-domain-option').count(),24);
    await choose(find('.dlh-domain-nav').getByRole('button',{name:'Tier 1'}));
    assert.equal(await grid.locator('.dlh-domain-option').count(),3);
    await grid.locator('img').first().waitFor();
    const columns = await grid.locator('section').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(columns,touch ? 1 : 3);
    if (!touch) {
      await grid.locator('img').nth(2).waitFor();
      await grid.locator('.dlh-domain-option').first().hover();
      assert.equal(await find('.dlh-hover').count(),0,'选卡时不应弹出另一张大图');
    }
    assert.equal(await grid.locator('.dlh-domain-option > :not(.dlh-face)').count(),0);
    assert(await grid.locator('img').first().evaluate(async img => {
      await img.decode();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img,0,0);
      return ctx.getImageData(0,0,1,1).data[3] === 0 &&
        getComputedStyle(img.parentElement).backgroundColor === 'rgba(0, 0, 0, 0)';
    }),'领域卡透明边缘丢失');
    await shot('domains');
    await grid.locator('input').fill('锈蚀');
    assert.equal(await grid.locator('.dlh-domain-option').count(),1);
    await choose(button('锈蚀枪管'));
    if (touch) await choose(button('加入卡组'));
    await grid.waitFor({state:'hidden'});
    const domain = find('[data-domain="dlht_p_spirit_rusted_barrel"]');
    await preview(domain,'domain');
    // 车卡器的原生自动保存有 300 ms 防抖。等当前角色实际写入后再验证恢复。
    await find('html').evaluate(async node => {
      const store = node.ownerDocument.defaultView.localStorage;
      for (let i=0;i<60;i++) {
        if (Object.keys(store).some(k => k.startsWith('dh_character_') && store.getItem(k)?.includes('dlht_p_spirit_rusted_barrel'))) return;
        await new Promise(done=>setTimeout(done,50));
      }
      throw Error('未保存异锁领域卡');
    });
    await desk.reload();
    await choose(desk.locator('#characters'));
    await find('input[name=name]').waitFor();
    await choose(sheet.getByRole('tab',{name:'人物档案'}));
    await arm.waitFor();
    assert.equal(await arm.innerText(),chosen.slot.name);
    await choose(sheet.getByRole('tab',{name:'卡组与成长'}));
    await domain.waitFor();
    await preview(domain,'domain-restored');
    if (!touch) {
      await desk.setViewportSize({width:840,height:660});
      await preview(domain,'domain-narrow');
      await desk.mouse.move(6,6);
      await desk.setViewportSize({width,height:820});
      await button('导出').click();
      const download = desk.waitForEvent('download');
      await sheet.getByText('导出JSON',{exact:true}).click();
      const saved = JSON.parse(await fs.readFile(await (await download).path(),'utf8'));
      assert.deepEqual(saved.equipment.weaponSlots.primary,chosen.slot);
      assert.equal(saved.cards[5].id,'dlht_p_spirit_rusted_barrel');
      assert.equal(saved.cards[5].name,'锈蚀枪管');
      assert.equal(saved.cards[5].type,'domain');
      assert(!saved.cards[5].imageUrl?.startsWith('blob:'));
    }
    assert.deepEqual(errors,[]);
    console.log(width+'px 通过枪械侧栏、垂直滚筒、分类记忆、装入武器栏、透明领域卡布局与筛选、大图、存档及重载');
  } catch (error) {
    await shot('failure');
    console.error(errors);
    throw error;
  } finally {
    await context.close();
  }
}
run(async browser => {
  await check(browser,1366,false);
  await check(browser,390,true);
  await check(browser,320,true);
}).catch(error => { console.error(error); process.exitCode = 1; });

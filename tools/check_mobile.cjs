const assert = require('node:assert/strict');
const { url,run } = require('./browser.cjs');

async function verify(browser) {
  const p = await browser.newPage({
    isMobile:true, hasTouch:true, viewport:{width:390,height:844}, reducedMotion:'no-preference'
  });
  const errors = [];
  p.on('pageerror',e => errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.addInitScript(() => {
    window.requests = 0;
    window.permission = 'denied';
    DeviceOrientationEvent.requestPermission = async () => {
      window.requests++;
      return window.permission;
    };
  });
  const tilt = p.locator('[data-do=tilt]');
  const open = () => p.tap('#gear');
  const enabled = () => tilt.getAttribute('aria-pressed');
  const turn = (gamma,beta=0,angle=0) => p.evaluate(async ([gamma,beta,angle]) => {
    Object.defineProperty(screen.orientation,'angle',{configurable:true,value:angle});
    dispatchEvent(new DeviceOrientationEvent('deviceorientation',{gamma,beta}));
    await new Promise(requestAnimationFrame);
    return parseFloat(getComputedStyle(document.querySelector('#heat')).getPropertyValue('--roll')) || 0;
  },[gamma,beta,angle]);

  await p.goto(url);
  await p.waitForSelector('.actor');
  assert.equal(await p.locator('.relation .steps').evaluate(el=>getComputedStyle(el).opacity),'1');
  await p.tap('[data-do=rel-up]');
  assert.equal(await p.textContent('.read-rel strong'),'+1');
  await p.tap('[data-do=rel-down]');
  await p.tap('.relation .dots');
  await p.waitForSelector('#sheet[data-kind=relation]');
  await p.keyboard.press('Escape');
  assert.equal(await enabled(),'false');
  assert.equal(await turn(30),0);
  assert.equal(await p.evaluate(() => window.requests),0);
  await open();
  await tilt.tap();
  assert.equal(await enabled(),'false');
  assert.equal(await p.evaluate(() => window.requests),1);
  assert.match(await p.innerText('#toast'),/权限/);
  await p.evaluate(() => window.permission = 'granted');
  await tilt.tap();
  assert.equal(await enabled(),'true');
  assert.equal(await turn(0),0);
  assert.equal(await turn(1),0);
  assert.equal(await turn(35),3.6);
  assert.equal(await turn(null,null),3.6);
  assert.equal(await turn(-35),-3.6);
  assert.equal(await turn(35,0,180),-3.6);
  await p.setViewportSize({width:844,height:390});
  // 等横屏的 resize 重置旧角度，再发送第一帧横屏传感器数据。
  await p.waitForFunction(() => !document.querySelector('#desk').style.getPropertyValue('--roll'));
  assert.equal(await turn(0,32,90),3.6);
  assert.equal(await turn(0,32,270),-3.6);
  await p.tap('#workshop');
  await p.waitForSelector('#app');
  assert.equal(await turn(35),0);
  await p.tap('[data-top=desk]');
  assert.equal(await turn(-35),-3.6);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForFunction(() => !document.querySelector('#desk').style.getPropertyValue('--roll'));
  assert.equal(await turn(35),0);
  await p.emulateMedia({reducedMotion:'no-preference'});
  await open();
  await tilt.tap();
  assert.equal(await enabled(),'false');
  await open();
  assert.equal(await turn(35),0);
  assert.equal(await p.evaluate(() => window.requests),2);

  await p.evaluate(() => delete DeviceOrientationEvent.requestPermission);
  await open();
  await tilt.tap();
  assert.equal(await turn(35),3.6);
  await open();
  await tilt.tap();
  await tilt.tap();
  await p.waitForFunction(() => document.querySelector('[data-do=tilt]').getAttribute('aria-pressed') === 'false');
  assert.match(await p.innerText('#toast'),/未收到/);
  await p.evaluate(() => { window.DeviceOrientationEvent = undefined; });
  await open();
  await tilt.tap();
  assert.equal(await enabled(),'false');
  assert.match(await p.innerText('#toast'),/不支持/);
  await open();

  await p.locator('#roster strong').evaluate(n => {n.textContent = '64';});
  for (const [width,height] of [[320,640],[365,812],[375,812],[390,844],[409,850],[421,850],[431,850],[461,850],[520,850],[601,850],[661,850],[768,1024],[801,390],[844,390],[900,700],[1061,700],[1121,800],[1181,840],[1280,720],[1440,900]]) {
    await p.setViewportSize({width,height});
    const fits = await p.evaluate(() => {
      const box = sel => document.querySelector(sel).getBoundingClientRect();
      const bar = box('.toolbar'), heat = box('#heat'), picker = box('.patron-picker'), room = box('#roomBadge');
      return picker.left > box('.logotype').right && picker.right < bar.left && bar.right <= innerWidth &&
        room.width > 0 && room.left >= 0 && room.right < heat.left &&
        (room.left > picker.right || room.top > picker.bottom) &&
        (picker.bottom < heat.top || picker.right < heat.left) &&
        (bar.bottom < heat.top || bar.left > heat.right) &&
        box('#statsToggle').right <= box('#workshop').left && box('#workshop').right <= box('#gear').left &&
        (!box('#characters').width || (box('#workshop').right <= box('#characters').left && box('#characters').right <= box('#gear').left));
    });
    assert(fits,'工具栏重叠 '+width+'×'+height);
  }
  assert.deepEqual(errors,[]);
  console.log('通过手机授权、拒绝、传感器失效、横竖屏倾斜、暂停和工具栏布局');
}

run(verify).catch(error => { console.error(error); process.exitCode = 1; });

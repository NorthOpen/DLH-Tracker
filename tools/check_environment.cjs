const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {root,url,run} = require('./browser.cjs');

run(async browser=>{
  const p = await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
  p.setDefaultTimeout(8000);
  const town = {
    isNPC:false,name:'钟楼广场',nameEn:'Clock Square',rank:'2',type:'社交',source:'测试',
    description:'钟声在屋顶之间回荡。',tendencies:'聚集人群',difficulty:'11',enemies:'信使（学徒，骑手）',
    decoratorColor:'#1c538a',highlightBgColor:'#852020',highlightTextColor:'#ffffff',
    imageSettings:{src:'',width:'350',height:'200',transform:'',hideBorder:false},
    traits:Array.from({length:5},(_,i)=>({
      name:`钟声 ${i+1} Chime`,type:i?'动作':'被动',fear:i===4,cost:i===4?'1':'0',
      desc:i?'听见**钟声**。':'关键成功：甲\n希望成功：乙\n恐惧成功：丙\n任意失败：丁',
      qs:'*谁敲响了钟？*'
    }))
  };
  const shot = async name=>{
    if (!process.argv.includes('--capture')) return;
    await p.mouse.move(0,0);
    await p.screenshot({path:path.join(root,'preview/screenshots','scene-'+name+'.png')});
  };
  const act = name=>p.locator(`[data-host="${name}"]:visible`).first().click();
  const exportCard = async ()=>{
    const pending = p.waitForEvent('download');
    await act('export');
    return JSON.parse(await fs.readFile(await (await pending).path(),'utf8'));
  };
  const input = async (selector,file)=>{
    await p.setInputFiles(selector,file);
    await p.locator('.host-page:not(.host-loading)').waitFor();
  };
  const read = card=>input('.catalog-tools input',typeof card==='string'? card :
    {name:'scene.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(card))});
  const poster = p.locator('.card-proof .scene-frame');
  const editor = p.locator('.scene-tools .scene-frame');
  const cover = async frame=>{
    await frame.locator('img').evaluate(img=>img.decode());
    const [w,h,left,top,right,bottom,ratio] = await frame.evaluate(f=>{
      const img = f.querySelector('img');
      const a = f.getBoundingClientRect(), b = img.getBoundingClientRect();
      return [f.clientWidth,f.clientHeight,a.left-b.left,a.top-b.top,b.right-a.right,b.bottom-a.bottom,
        img.offsetWidth/img.offsetHeight*img.naturalHeight/img.naturalWidth];
    });
    assert(w>0 && Math.abs(w-h)<2,`照片比例 ${w} × ${h}`);
    assert(Math.abs(ratio-1)<.02,'照片被拉伸');
    assert(Math.min(left,top,right,bottom)>-1,'取景边缘露白');
  };
  const check = async ()=>{
    const over = await p.evaluate(()=>[...document.querySelectorAll('.host-page,.scene-mast,.scene-paper,.scene-tools,.host-fields,.host-stage,.scene-feature,summary,.scene-roll,.host-editor,.trait-controls,.trait-controls label')]
      .filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.scrollWidth,n.clientWidth]));
    assert.deepEqual(over,[]);
  };
  const drag = async (frame,x,y)=>{
    const a = await frame.boundingBox();
    const start = {x:a.x+a.width/2,y:a.y+a.height/2};
    await p.mouse.move(start.x,start.y);
    await p.mouse.down();
    await p.mouse.move(start.x+x,start.y+y,{steps:5});
    await p.mouse.up();
  };
  await p.goto(url+'#host');
  await p.click('[data-kind-key=environment]');
  await p.evaluate(()=>document.fonts.ready);
  assert.equal(await p.innerText('[data-kind-key=environment] strong'),'0');
  assert.equal(await p.locator('[data-host=pick]').count(),0);
  assert.equal(await p.inputValue('[data-field=name]'),'');
  assert(await p.locator('[data-suggest]').isHidden());
  await p.click('[data-kind-key=enemy]');
  await p.fill('[data-field=name]','守钟人');
  await act('save');
  await p.click('[data-kind-key=environment]');
  await read(town);
  await shot('no-photo');
  assert.deepEqual(await exportCard(),town);
  assert.equal(await p.locator('.scene-feature').count(),5);
  assert.equal(await p.locator('.scene-roll').count(),4);
  assert.equal(await p.locator('.scene-fear').innerText(),'1 恐惧');
  assert(!(await p.innerText('.scene-paper')).includes('*'));
  await act('art');
  await shot('empty');
  await input('.art-tools input',path.join(root,'art/desk/background.jpg'));
  await cover(editor);
  await cover(poster);
  await shot('crop');
  await drag(poster,75,50);
  const portrait = await exportCard();
  assert(portrait.imageSettings.src.startsWith('data:image/webp;base64,'));
  assert.equal(portrait.imageSettings.width,portrait.imageSettings.height);
  assert.match(portrait.imageSettings.transform,/translate\([1-9][\d.]*%, 0%\)/);
  assert.deepEqual({...portrait,imageSettings:town.imageSettings},town);
  await editor.press('ArrowLeft');
  assert.notEqual((await exportCard()).imageSettings.transform,portrait.imageSettings.transform);
  await p.locator('[data-setting=zoom]').press('End');
  await drag(editor,-450,-360);
  await cover(editor);
  await cover(poster);
  assert.match((await exportCard()).imageSettings.transform,/scale\(3\)/);
  await act('reset-crop');
  assert.equal((await exportCard()).imageSettings.transform,'');
  await p.check('[data-setting=hideBorder]');
  assert.equal(await p.locator('.borderless').count(),2);
  await p.uncheck('[data-setting=hideBorder]');
  await act('archmother');
  await act('profile');
  await shot('town');
  await p.selectOption('[data-suggest]','守钟人');
  await p.fill('[data-field=nameEn]','Outpost');
  await p.fill('[data-field=tendencies]','误导旅人');
  await act('features');
  await p.locator('[data-sub=fear]').first().check();
  await p.locator('[data-sub=cost]').first().fill('2');
  await p.locator('[data-sub=type]').first().selectOption('反应');
  await p.locator('[data-sub=qs]').first().fill('*谁泄露了秘密？*');
  await check();
  await shot('features');
  await p.locator('[data-host=append][data-array=traits]').click();
  const last = p.locator('.edit-entry').last();
  await last.locator('[data-sub=name]').fill('雨夜');
  await last.locator('[data-sub=desc]').fill('**暴雨** <img src=x onerror=alert(1)>');
  await shot('last');
  await act('save');
  const saved = await exportCard();
  assert.equal(saved.enemies,town.enemies+'、守钟人');
  assert.equal(saved.tendencies,'误导旅人');
  assert.equal(saved.nameEn,'Outpost');
  assert.deepEqual(saved.traits[0],{...town.traits[0],fear:true,cost:'2',type:'反应',qs:'*谁泄露了秘密？*'});
  assert.deepEqual(saved.traits.at(-1),{name:'雨夜',type:'被动',fear:false,cost:'0',desc:'**暴雨** <img src=x onerror=alert(1)>',qs:''});
  assert.equal(await p.locator('.scene-feature img').count(),0);
  await act('new');
  await read(portrait);
  await cover(poster);
  assert.deepEqual(await exportCard(),portrait);
  for (const width of [1280,1024,921,920,390,320]) {
    await p.setViewportSize({width,height:844});
    if (width<=920) await act('preview');
    await cover(poster);
    await check();
    await shot(String(width));
    if (width<=920) {
      await p.locator('summary').first().click();
      assert.equal(await p.locator('details[open]').count(),4);
      await p.locator('summary').first().click();
      await act('editor');
      await act('art');
      await cover(editor);
      await check();
      if (width===390) await shot('mobile-crop');
      await act('features');
      await check();
    }
  }
  await p.setViewportSize({width:1440,height:900});
  await act('stage');
  await p.click('#sheet button[type=submit]');
  await p.waitForURL(url);
  await p.reload();
  await p.click('#environment');
  await cover(poster);
  assert.deepEqual(await exportCard(),portrait);
  await act('art');
  await act('clear-art');
  assert.equal(await poster.count(),0);
  assert.equal((await exportCard()).imageSettings.src,'');
  const tall = await p.evaluate(()=>{
    const c = document.createElement('canvas');
    c.width = 120;c.height = 480;
    return c.toDataURL().split(',')[1];
  });
  await p.locator('.scene-paper').evaluate((card,base64)=>{
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0))],'tall.png',{type:'image/png'}));
    card.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}));
  },tall);
  await p.locator('.host-page:not(.host-loading)').waitFor();
  await drag(editor,60,-420);
  await cover(editor);
  await cover(poster);
  assert.match((await exportCard()).imageSettings.transform,/translate\(0%, -150%\)/);
  await act('save');
  await act('new');
  await p.fill('[data-field=name]','荒原');
  const fresh = await exportCard();
  assert.deepEqual(Object.keys(fresh).sort(),Object.keys(town).sort());
  assert.deepEqual(fresh.imageSettings,{...town.imageSettings,height:'350'});
  assert.equal(fresh.nameEn+fresh.tendencies+fresh.enemies,'');
  await act('save');
  await read({...town,imageSettings:{src:'https://invalid.test/photo.png'}});
  await p.waitForSelector('.host-notice.error');
  await read({name:'旧港',isNPC:false,type:'穿越',difficulty:'11',rank:'1',impulses:'大雾',
    potentialAdversaries:['海盗','守卫'],traits:[{name:'落水',flavor:'谁落水了？',desc:'动作：浪涌'}],
    imageSrc:portrait.imageSettings.src,imageTransform:'scale(1.2)',imageSettings:{shape:'circle',hideBorder:true}});
  const old = await exportCard();
  assert.equal(old.tendencies,'大雾');
  assert.equal(old.enemies,'海盗、守卫');
  assert.equal(old.imageSettings.transform,'scale(1.2)');
  assert.equal(old.imageSettings.src,portrait.imageSettings.src);
  assert.deepEqual(old.traits[0],{name:'落水',type:'动作',desc:'浪涌',fear:false,cost:'0',qs:'谁落水了？'});
  assert.deepEqual(errors,[]);
  console.log('通过环境样例与旧版迁移、横竖照片、拖动缩放、编辑与上桌重载、两套主题和手机布局');
}).catch(error=>{console.error(error);process.exitCode=1});

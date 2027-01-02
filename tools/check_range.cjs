const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {url,run} = require('./browser.cjs');

function checkOwnership() {
  // 直接把移动请求交给主持端，验证权限不依赖玩家界面上的按钮。
  let receive;
  const table = {
    battle:true,room:{key:'room',members:[{token:'A',seat:'a'},{token:'B',seat:'b'}]},
    players:[{seat:'a',battlePos:0},{seat:'b',battlePos:1}],playerCount:2
  };
  const Campaign = vm.runInNewContext(readFileSync(path.join(__dirname,'../src/table.js'),'utf8')+'\nCampaign',{
    window:{__DESK_ART__:{groups:[]},__DL__:{effects:{}}}
  });
  const room = vm.runInNewContext(readFileSync(path.join(__dirname,'../src/room.js'),'utf8')+'\ncampaignRoom',{
    location:{hash:''},window:{addEventListener(){}},Campaign,
    RoomState:{token:()=>'',valid:()=>true,project:t=>t,pack:v=>v},
    connectRoom:opts=>{receive=opts.received;}
  })({table:()=>table,change:fn=>fn(),busy:()=>false});
  room.committed(table);
  const peer={send(){}};
  receive(peer,{type:'hello',token:'A'});
  const post=(seat,cell)=>receive(peer,{type:'move',seat,cell});
  const cells=()=>table.players.map(p=>p.battlePos);
  post('b',-2);
  for (const x of [5,-5,1.2,'0',null]) post('a',x);
  assert.deepEqual(cells(),[0,1]);
  post('a',-4);
  assert.deepEqual(cells(),[-4,1]);
  table.players[0].conditions=['束缚'];
  receive(peer,{type:'conditions',seat:'a',conditions:[]});
  post('a',1);
  assert.deepEqual(table.players[0].conditions,['束缚']);
  assert.deepEqual(cells(),[-4,1]);
  table.players[0].conditions=[];
  for (const state of ['昏迷','死亡']) {
    table.players[0].combatState=state;
    post('a',1);
    receive(peer,{type:'use',seat:'a',index:0});
    receive(peer,{type:'stat',seat:'a',index:0,delta:1});
    assert.deepEqual(cells(),[-4,1]);
  }
  delete table.players[0].combatState;
  table.battle=false;
  post('a',0);
  assert.deepEqual(cells(),[-4,1]);
}

checkOwnership();
run(async browser=>{
  const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.goto(url);
  await p.waitForSelector('.actor');
  const player=p.locator('.player[data-pos="0"]'),enemy=p.locator('.enemy');
  const cell=x=>p.locator('.cell-target[data-cell="'+x+'"]');
  const bracket=x=>p.locator('.range-bracket[data-cell="'+x+'"]');
  const distance=()=>enemy.getAttribute('data-distance');
  const position=()=>player.getAttribute('data-cell');
  const drag=async (who,to)=>{
    const hit=who.locator('.portrait-hit');
    const from=await hit.boundingBox();
    await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await p.mouse.down();
    await p.mouse.move(from.x+from.width/2+20,from.y+from.height/2+20,{steps:3});
    await p.waitForSelector('.drag-card');
    const box=await to.boundingBox();
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2,{steps:5});
    await p.mouse.up();
    assert(await p.isHidden('.cell-strip'));
  };
  assert(await p.isHidden('#rangeAxis'));
  await p.click('#battle');
  assert.equal(await position(),'0');
  assert.equal(await distance(),'近战范围');
  assert.equal(await bracket(0).count(),1);
  const bound=await bracket(0).boundingBox();
  assert(Math.abs(bound.x-(await player.boundingBox()).x)<1);
  const end=await enemy.boundingBox();
  assert(Math.abs(bound.x+bound.width-end.x-end.width)<2);
  const ranges=['近战范围','邻近范围','近距离范围','远距离范围','极远范围'];
  for (let i=1;i<5;i++) {
    await drag(player,cell(-i));
    assert.equal(await position(),String(-i));
    assert.equal(await distance(),ranges[i]);
  }
  await drag(enemy,cell(4));
  assert.equal(await distance(),'极远范围');
  assert.equal(await player.getAttribute('data-distance'),'');
  await enemy.locator('.portrait-hit').click();
  assert.equal(await player.getAttribute('data-distance'),'极远范围');
  await drag(enemy,player);
  assert.equal(await player.getAttribute('data-distance'),'近战范围');
  assert.equal(await p.locator('.player[data-pos="3"]').getAttribute('data-distance'),'邻近范围');
  assert.equal(await bracket(-4).count(),1);
  await p.keyboard.press('Control+z');
  assert.equal(await enemy.getAttribute('data-cell'),'4');
  await player.locator('.range-flag').press('Enter');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter');
  assert.equal(await position(),'-3');
  await player.locator('.range-flag').click();
  await cell(3).click();
  await p.reload();
  await p.waitForSelector('.range-bracket');
  assert.equal(await position(),'3');
  assert.equal(await distance(),'邻近范围');
  const sorted=await p.locator('.actor').evaluateAll(list=>list.sort((a,b)=>a.offsetLeft-b.offsetLeft).map(a=>+a.dataset.cell));
  assert.deepEqual(sorted,[-3,-2,-1,3,4]);
  assert(await p.evaluate(()=>{
    const t=Campaign.fresh(true);
    for (const person of [...t.players,...t.enemies]) delete person.battlePos;
    t.encounters=[{name:'旧预设',members:structuredClone(t.enemies)}];
    Campaign.validated(t);
    if (t.players[2].battlePos!==-2 || t.encounters[0].members[0].battlePos!==0) return false;
    t.enemies[0].battlePos=5;
    try { Campaign.validated(t); return false; } catch { return true; }
  }));
  await p.click('#heat [data-n="3"]');
  await p.click('#battle');
  assert(await p.isHidden('#rangeAxis'));
  assert.deepEqual(errors,[]);
  console.log('通过站位权限、拖拽与同格、五档相对距离、敌方视角、键盘、撤销、存档和迁移');
}).catch(error=>{console.error(error);process.exitCode=1;});

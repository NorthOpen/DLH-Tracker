  const GUN_GROUPS = ['手枪与左轮', '全尺寸长管枪械', '全自动', '玄冥军火', '特工装备与实验火器'];
  const GUN_RULES = {
    "贴身": "巴掌大小的袖珍尺寸。可轻易藏入西装马甲暗袋、淑女手包、高跟鞋筒甚至礼帽夹层中。除非遭到脱衣搜身，否则绝不会在常规盘查中暴露。 需要隐蔽持枪证才可合法携带，若被发现在无证情况下携带此类武器，不仅将会立刻提升热度，还有可能当场被请去警局喝茶。",
    "遮罩": "标准尺寸的腰间火器或截短武器。必须借助宽大的大衣、腋下枪套、工具包或报刊遮蔽才能在不引人注目的情况下携行。一旦你进行剧烈的攀爬、全速奔跑或近身肉搏，遮罩便可能失效并暴露出武器轮廓。",
    "显眼": "无法随身藏匿的军用长枪或重型火器。在纽约的街道或公共场所亮出带有此标签的武器会立即引发人群骚动。若你试图在众目睽睽之下亮出这类家伙，主持人立即获得 1 恐惧点。",
    "违禁": "受《国家火器法》严令禁止的全自动火器、截短猎枪、军用消音器或非法秘术军火。若在警方盘查中被搜出，或经现场勘验确认动用了此类军火，小队的热度将面临直接升入 4级（侦办） 或 5级（拘捕） 的风险。",
    "抛壳": "半自动与全自动枪械的机械特征。每次开火都会在地面噼里啪啦地洒下滚烫的弹壳。若小队在撤离现场前未能抽出时间清理弹壳，NYPD弹道鉴识科能通过撞针与抽壳钩痕迹锁定枪械，使主持人放置或推进 1 格警局取证倒计时。",
    "黑枪": "被锉去了出厂序列号、或从未在市政档案中留存样本的地下黑市火器。警方无法直接查出持枪人身份；但一旦在搜身时被当场人赃并获，任何持枪证或正当防卫辩词都将显得格外无力。",
    "转轮": "经典左轮手枪的机械特征，且机械结构极其可靠。",
    "快拔": "配备了快拔枪套的，专为一招制胜风格人士准备的优雅火器。",
    "消音": "特制消音管与亚音速弹药吸收了绝大部分火药燃气。开火时仅有沉闷的机簧撞击声，较难惊动隔壁房间或街区巡警，但武器的有效射程会因此缩短一级。",
    "毁伤": "大号鹿弹或达姆弹头带来的血腥破坏。对近战或邻近范围内的目标命中时，直接伤害额外 +1 生命点。被击中的部位或木门家具将被轰得支离破碎、血肉模糊，现场极难被被伪装成意外或自杀；同时，剧烈的散射使其无法对远距离及更远目标造成有效杀伤，在向远距离与更远距离的目标掷骰时，需要承受-8的衰减减值。",
    "制止力": "重型弹头带来的沉重动能。当你掷出带有希望的成功并使目标标记至少 1 生命点时，这股冲击力可将目标直接掀翻在地。面对体型庞大或极具重量的物体不会生效。",
    "轰鸣": "震耳欲聋的枪口火光与火药爆鸣。在幽闭室内开火会震得所有人耳膜嗡鸣，其声浪将会立即引起附近生物的警觉。",
    "倾泻": "具备全自动连发能力的管制火器。开火时，你可以选择标记 1 压力点扣死扳机，从以下两项效果中选择一项生效： 横扫：本次攻击同时对目标邻近范围内的另一名敌人造成同等伤害。 压制：将弹雨倾泻在近距离内的一个区域。该区域内的所有敌人在下次行动中若想离开掩体或从容开火，必须先标记 2 压力点强行冲过火线；否则只能死死缩在掩体后方。",
    "贯穿": "高初速全威力步枪弹或钨芯穿甲弹。弹头能够轻易撕裂汽车铁皮、薄砖墙与寻常防具，目标无法通过借用普通掩体或标记护甲槽来减免本次伤害。",
    "双管": "并列双管结构。开火时你可以宣布同时扣下双扳机，使本次射击造成的伤害额外 +2 生命点，但射击结束后武器将立即陷入空膛状态。",
    "精准": "拥有修长枪管与精密瞄具。在近战范围开火时具有劣势；但若你在远距离或极远距离先标记 1 压力点进行瞄准，本次攻击掷骰将获得优势。",
    "元灵蚀刻": "经由费尔法克斯工业生产或秘术改造、铭刻了导灵回路的符文火器。其造成的伤害视为魔法/元灵伤害，但开火后会在现场残留难以抹除的秘术痕迹。",
    "转轮结构": "经典左轮手枪的机械特征，且机械结构极其可靠。",
    "伪装": "没人规定你必须把你的家伙赤裸裸地背在背上！只要花费少量金钱或巧思，玩家可以为显眼武器配置一套伪装，使其具有伪装叙事标签。例如定制的乐器盒、高尔夫球袋或是粗麻布卷。处于伪装状态下时，该武器不触发显眼的负面效果；但在突发战斗中，你需要先花费 1 压力点，或耗费一次聚焦解开伪装，才能拔出武器迎战。"
  };
  // 每张照片的取景框左上角、完整宽度、顺时针角度、是否只在卡面翻转。
  const gunFrames = {
    '01':[876,156,866,5], '02':[849,156,924,5], '03':[835,157,924,5],
    '04':[819,158,1010,5.2], '05':[726,167,1640,4,true],
    '08':[745,175,1260,4], '09':[681,184,1695,3.6], '10':[686,148,1650,4,true],
    '11':[711,157,1580,1.9,true], '12':[708,154,1060,4,true],
    '13':[705,160,1510,3], '16':[792,173,1130,5],
    '18':[908,177,773,-16,true], '19':[925,169,796,5,true], '20':[685,166,1610,4,true]
  };
  const gunPhotos = {};
  const edgeWidths = {'05':4.6, '11':4.1, '12':3.8};
  for (const [number,source] of Object.entries(window.__PHOTO_CREDITS__)) {
    const key = 'gun_photo_'+number;
    const [x,y,width,angle,flip=false] = gunFrames[number];
    gunPhotos[key] = {...source,x,y,width,angle,flip,edge:edgeWidths[number] ?? 2.2,redSpill:number==='12'};
  }

  // 只压暗透明轮廓内侧，保留细部的覆盖率。按原图缓存，编辑时直接重绘。
  const photoSurfaces = new WeakMap();
  function framedPhoto(image, {edge,redSpill}) {
    if (photoSurfaces.has(image)) return photoSurfaces.get(image);
    const surface = document.createElement('canvas');
    const w = surface.width = image.naturalWidth, h = surface.height = image.naturalHeight;
    const ctx = surface.getContext('2d');
    ctx.drawImage(image,0,0);
    const pixels = ctx.getImageData(0,0,w,h), rgba = pixels.data;
    const stride = w+2, dist = new Float32Array(stride*(h+2));
    // 两次扫描计算到透明区的距离，含扳机护圈等内孔和紧贴图边的部分。
    for (let y=0; y<h; y++) {
      let i=(y+1)*stride+1, a=y*w*4+3;
      for (let x=0; x<w; x++,i++,a+=4) {
        if (!rgba[a]) continue;
        dist[i] = rgba[a]/255 + Math.min(dist[i-1],dist[i-stride],
          dist[i-stride-1]+.414,dist[i-stride+1]+.414);
      }
    }
    for (let y=h-1; y>=0; y--) {
      let i=(y+1)*stride+w, p=((y+1)*w-1)*4;
      for (let x=w-1; x>=0; x--,i--,p-=4) {
        if (!rgba[p+3]) continue;
        dist[i] = Math.min(dist[i],rgba[p+3]/255 + Math.min(dist[i+1],dist[i+stride],
          dist[i+stride-1]+.414,dist[i+stride+1]+.414));
        if (redSpill && dist[i]<edge+3) {
          const limit = rgba[p+1]+Math.max(6,rgba[p+1]-rgba[p+2]);
          rgba[p] = Math.min(rgba[p],limit);
        }
        if (dist[i]>=edge+.5) continue;
        const t = Math.min(1,(edge+.5-dist[i])/(edge*.7));
        const ink = .91*t*t*(3-2*t);
        for (let c=p; c<p+3; c++) rgba[c] -= Math.max(0,rgba[c]-15)*ink;
      }
    }
    ctx.putImageData(pixels,0,0);
    photoSurfaces.set(image,surface);
    return surface;
  }
  const GUNS = [
    [0,'勃朗宁 M1906 袖珍手枪','.25 ACP','敏捷','单手','邻近',1,'贴身 抛壳 快拔','photo_01'],
    [0,'柯尔特“警探特装型”左轮','Colt Detective Special .38','本能或敏捷','单手','近距离',1,'贴身 转轮 轰鸣 快拔','photo_02'],
    [0,'瓦尔特 PPK 半自动手枪','7.65mm 勃朗宁口径','敏捷或风度','单手','近距离',1,'贴身 抛壳','photo_03'],
    [0,'柯尔特 M1911A1 军用手枪','.45 ACP','力量或敏捷','单手','近距离',2,'遮罩 制止力 抛壳 轰鸣','photo_04'],
    [1,'温彻斯特 M1897','12号口径泵动霰弹枪','力量','双手','近距离',2,'显眼 毁伤 抛壳 轰鸣','photo_05'],
    [1,'伊萨卡 M37 警用霰弹枪','Ithaca 37 “Stakeout” 12号口径','力量或本能','双手','近距离',2,'显眼 毁伤 制止力 抛壳 轰鸣',''],
    [1,'“卢帕拉”锯短双管猎枪','Sawed-off Double Barrel','力量或本能','双手','邻近',2,'遮罩 毁伤 双管 违禁 轰鸣',''],
    [1,'M1 卡宾枪伞兵折叠型','M1A1 Carbine .30 口径','敏捷','双手','近距离',2,'遮罩 抛壳 轰鸣','photo_08'],
    [1,'M1“加兰德”半自动步枪','M1 Garand .30-06 口径','力量或敏捷','双手','远距离',2,'显眼 贯穿 制止力 抛壳 轰鸣','photo_09'],
    [1,'温彻斯特 M70 猎鹿步枪','Winchester Model 70','敏捷或知识','双手','极远',2,'显眼 精准 贯穿 轰鸣','photo_10'],
    [2,'汤姆逊 M1928A1 冲锋枪','.45 ACP','力量','双手','近距离',2,'显眼 倾泻 制止力 抛壳 违禁 轰鸣','photo_11'],
    [2,'M3 冲锋枪','.45 ACP','敏捷或力量','双手','近距离',2,'遮罩 倾泻 抛壳 违禁 轰鸣','photo_12'],
    [2,'勃朗宁 M1918 自动步枪','BAR .30-06 口径','力量','双手','远距离',3,'显眼 倾泻 贯穿 制止力 抛壳 违禁 轰鸣','photo_13'],
    [3,'邪异战术解决方案 Mk.IV 卡宾枪','Fairfax “Soul-Breaker”','知识或本能','双手','近距离',2,'遮罩 元灵蚀刻 制止力 违禁',''],
    [3,'“塞勒姆的宽恕”断头台猎魔弩枪','Consecrated Crossbow Arrow','力量或本能','双手','近距离',2,'遮罩 消音 贯穿 元灵蚀刻 违禁',''],
    [4,'威尔洛德 Mk.II 栓动微声手枪','Welrod Mk.II .32 ACP','敏捷或知识','单手','邻近',1,'遮罩 消音 违禁 贴身 快拔','photo_16',
      "拧栓闭锁｜采用独特的手动旋转后拉枪机，无自动抛壳动作，但每次射击后必须用双手拧动枪尾旋钮手动上膛。\n极致静音｜由于特制结构与次抛型消音枪管，正常情况下，人群很难认为其制造出的响动是一声枪响。"],
    [4,'韦伯利-福斯贝里自动转轮','Webley-Fosbery Auto-Revolver .455','本能或风度','单手','近距离',2,'遮罩 转轮结构 制止力 轰鸣','',
      "后座回转｜依靠开火时的后坐力驱动上枪身滑行，自动旋转弹巢并扳倒击锤。使用此枪进行速射拨锤时，还能使本次攻击掷骰获得 +1 修正。"],
    [4,'毛瑟 M1932 速射型盒子炮','Mauser C96 “Schnellfeuer” 7.63mm','力量或敏捷','单手','近距离',2,'遮罩 倾泻 贯穿 抛壳 违禁 轰鸣','photo_18',
      "横握扫射｜由于结构问题，枪身过于大幅度的上跳迫使老练的枪手在开启全自动模式时，必须将枪身横置90度平端扫射，借助后坐力自然拉出一条水平扇面火线。当你触发#倾泻的横扫时，无需标记 1 压力点即可免费波及目标邻近的另一名敌人；但开火后武器立即陷入空膛。"],
    [4,'雷明顿 M1866 双管德林杰','Remington Double Derringer .41','风度或敏捷','单手','近战',1,'贴身 双管 轰鸣','photo_19',
      "攻其不备｜上下叠管结构的掌心雷使此枪还没有一包好彩香烟大。当你在假装投降、握手、敬酒或递烟的瞬间突然从袖口滑出此枪射击时，目标无法做出闪避或标记护甲槽减伤。"],
    [4,'温彻斯特 M1895 杠杆步枪','Winchester 1895 .405 口径','力量或本能','双手','远距离',3,'显眼 制止力 贯穿 抛壳 轰鸣','photo_20',
      "杠杆大药｜不同于传统管状弹仓，它使用盒式弹仓装填硕大的尖头猎象弹。哪怕面对体型庞大的猎物，其#制止力依然能够生效。"]
  ].map(([group,title,gunModel,gunAttr,gunGrip,gunRange,damage,gunTags,art,gunNotes='']) => ({
    mode:'gun',theme:'weapon',title,gunGroup:GUN_GROUPS[group],gunModel,gunAttr,gunGrip,gunRange,
    gunDamage:String(damage),gunTags,gunArt:art ? 'gun_'+art : '',gunNotes,gunSummary:true
  }));

  const blankGun = () => ({
    mode:'gun',theme:'weapon',title:'',gunModel:'',gunAttr:'',gunDamage:'',gunArt:'',
    gunGroup:GUN_GROUPS[0],gunGrip:'单手',gunRange:'近距离',gunTags:'',gunNotes:'',gunSummary:true
  });
  const gunTags = st => [...new Set(String(st.gunTags || '').split(/[\s#＃,，、|｜]+/).filter(Boolean))];
  // 部分原图在枪托处截断，贴齐卡边展示。
  const croppedGuns = new Set(['wraith','viper','engineer','hornet','werewolf','ivy','gigawatt','haze','fathom','bull','bebop','chrono','warden']);
  const gunKeys = Object.keys(IMG).filter(k => k.startsWith('gun_'));
  const gunArtKey = c => c.gunArt || '';
  const cardImage = c => c.mode === 'gun' ? gunArtKey(c) : c.iconSrc;
  const cardImageData = c => c.mode === 'gun' ? c.gunData : c.iconData;

  function gunPanel(st) {
    const options = (items, value) => items.map(v => `<option${value===v?' selected':''}>${esc(v)}</option>`).join('');
    const field = (label,key,list) => `<div class="field"><label>${label}</label>${list ?
      `<select data-bind="${key}">${options(list,st[key])}</select>` :
      `<input type="text" data-bind="${key}" value="${esc(st[key])}">`}</div>`;
    const selected = gunTags(st);
    return `<section class="sec gun-face">
      ${field('名称','title')}${field('型号 / 口径','gunModel')}
      ${field('类别','gunGroup',GUN_GROUPS)}
      <div class="gun-fields">${field('属性','gunAttr')}${field('握持','gunGrip',['单手','双手'])}
      ${field('有效射程','gunRange',['近战','邻近','近距离','远距离','极远'])}${field('直接伤害 · 生命点','gunDamage')}</div>
    </section>
    <section class="sec" data-part="effects">
      <h2>叙事标签</h2>
      <div class="gun-tags">${Object.entries(GUN_RULES).filter(([key])=>key!=='转轮结构'||selected.includes(key)).map(([key,rule])=>
        `<button class="mode-btn" data-act="gun-tag" data-tag="${key}" title="${esc(rule)}" aria-pressed="${selected.includes(key)}">${key}</button>`).join('')}</div>
      <input type="text" aria-label="标签列表" placeholder="标签以空格分隔" data-bind="gunTags" value="${esc(st.gunTags)}">
      <label class="switch"><input type="checkbox" data-bind="gunSummary" ${st.gunSummary?'checked':''}><span class="track"></span><span class="lbl">显示标签效果</span></label>
    </section>
    <section class="sec" data-part="effects"><h2>专属效果</h2>
      <textarea aria-label="专属效果" data-bind="gunNotes" rows="5" placeholder="标签名｜效果描述，每行一条">${esc(st.gunNotes)}</textarea>
    </section>
    <section class="sec" data-part="icon"><h2>枪械配图</h2>
      <button class="btn" data-act="upload">上传图片</button>
      <button class="btn ghost" data-act="gun-art" data-art=""${st.gunArt?'':' disabled'}>移除配图</button>
      <div class="gun-gallery"></div>
    </section>`;
  }

  function renderGunGallery(st) {
    const gallery = $('.gun-gallery');
    if (gallery.hasChildNodes()) return;
    gallery.innerHTML = Object.keys(gunPhotos).sort().map(key=>{
      const name = esc(gunPhotos[key].title);
      return `<button data-act="gun-art" data-art="${key}" title="${name}" aria-pressed="${key===st.gunArt}"><img loading="lazy" class="${gunPhotos[key]?.flip?'facing-left':''}" src="${IMG[key]}" alt="${name}"></button>`;
    }).join('');
  }

  function paintGun(ctx, st) {
    const od = octx;
    MARGIN_NOW = st.fullBleed ? 0 : MARGIN;
    PW = off.width - 2*MARGIN_NOW;
    PH = off.height - 2*MARGIN_NOW;
    od.setTransform(1,0,0,1,0,0);
    od.clearRect(0,0,off.width,off.height);
    od.save();
    od.translate(MARGIN_NOW,MARGIN_NOW);
    const cream = '#fff3df', muted = '#e1caa7', pad = 65;
    const text = (str,x,y,size,width,color=cream,align='left',weight=600,italic=false) => {
      od.fillStyle=color;
      od.textAlign=align;
      od.font=font(size,weight,italic);
      od.fillText(str,x,y,width);
    };
    function box(x,y,w,h,r,color) {
      od.beginPath();
      roundRect(od,x,y,w,h,r);
      od.fillStyle=color;
      od.fill();
    }
    const rows = [];
    const tags = gunTags(st);
    if (st.gunSummary!==false) {
      for (const tag of tags) if (Object.hasOwn(GUN_RULES,tag)) rows.push([tag,GUN_RULES[tag]]);
    }
    for (const line of String(st.gunNotes || '').split(/\n/).map(s=>s.trim()).filter(Boolean)) {
      const cut = line.indexOf('｜');
      rows.push(cut < 0 ? ['',line] : [line.slice(0,cut),line.slice(cut+1)]);
    }
    const title=st.title||'未命名';
    const dmg=(st.gunDamage||'—')+' 生命点';
    const dw=Math.min(430,tw(font(68,600),dmg));
    const x=PW-pad-dw;
    const titleWidth=x-115-Math.min(255,tw(font(53,500),'直接伤害'))-42-pad;
    const titleSize=Math.min(103,103*titleWidth/tw(font(103,600),title));
    const titleTop=57;
    function baseline(str,size,weight) {
      od.font=font(size,weight);
      return titleTop+(od.measureText(str).actualBoundingBoxAscent ?? size*.88);
    }
    const groupY=titleTop+titleSize+62;
    const modelY=groupY+(st.gunGroup?68:0);
    const chips=[];
    let chipX=pad,chipY=(st.gunModel?modelY:st.gunGroup?groupY:titleTop+titleSize)+48;
    for (const tag of tags) {
      const w=Math.min(PW-2*pad,tw(font(50,500),tag)+48);
      if (chipX+w>PW-pad-405) {chipX=pad; chipY+=100;}
      chips.push({tag,x:chipX,y:chipY,w});
      chipX+=w+18;
    }
    const header=Math.max(565,chipY+215);
    const two=rows.length>=3;
    const width=two ? (PW-2*pad-78)/2 : PW-2*pad;
    function layout(k) {
      const size=46*k, lineH=Math.round(size*1.36);
      const f=font(size,500), bf=font(size,600);
      const items=rows.map(([name,desc])=>{
        const lines=wrap((name?'**'+name+'**　':'')+desc,f,bf,width-size);
        return {lines,h:lines.length*lineH+size*.78};
      });
      const total=items.reduce((sum,r)=>sum+r.h,0);
      let split=items.length, height=total, left=0;
      if (two) {
        for (let i=1;i<items.length;i++) {
          left+=items[i-1].h;
          const taller=Math.max(left,total-left);
          if (taller<height) {height=taller; split=i;}
        }
      }
      return {lineH,f,bf,columns:[items.slice(0,split),items.slice(split)],height};
    }
    let k=Math.max(.85,Math.min(1.15,Number(st.density)||1));
    let plan=layout(k);
    while (st.autoFit && header+plan.height+45>PH && k>.34) plan=layout(k-=.02);
    const {lineH,f,bf,columns,height}=plan;
    const overflow=header+height+36>PH;
    const top=rows.length ? Math.max(header,Math.min(PH-height-45,PH*(gunArtKey(st) ? .75 : .42))) : PH-167;
    const bg=od.createLinearGradient(0,0,PW,0);
    bg.addColorStop(0,'#493516');
    bg.addColorStop(1,'#271904');
    box(0,0,PW,PH,24,bg);
    od.clip();
    const texture=IMAGES.weapon_panel_bg;
    od.drawImage(texture,0,0,PW,PW*texture.naturalHeight/texture.naturalWidth);
    od.fillStyle='#1f171254';
    od.fillRect(0,0,PW,top);
    const gun=ensureIconImg(gunArtKey(st));
    if (gun) {
      const cropped=croppedGuns.has(gunArtKey(st).slice(4));
      const scale=Math.min((PW-925)/gun.naturalWidth,(top-118)/gun.naturalHeight);
      const w=gun.naturalWidth*scale,h=gun.naturalHeight*scale;
      od.save();
      od.shadowColor='#180f08cc'; od.shadowBlur=25; od.shadowOffsetY=15;
      od.beginPath();od.rect(0,0,PW,top);od.clip();
      const photo = gunPhotos[gunArtKey(st)];
      if (photo) {
        const width = photo.width * PW / 2024;
        od.translate(photo.x * PW / 2024, photo.y + Math.max(0,top-565)*.31);
        od.rotate(photo.angle*Math.PI/180);
        if (photo.flip) { od.translate(width,0); od.scale(-1,1); }
        od.shadowColor='#120a05ed'; od.shadowBlur=20; od.shadowOffsetY=13;
        od.imageSmoothingQuality='high';
        od.drawImage(framedPhoto(gun,photo),0,0,width,width*gun.naturalHeight/gun.naturalWidth);
      } else {
        od.drawImage(gun,cropped?PW-w+2:PW-w-42,cropped?top-h+3:(top+140-h)/2,w,h);
      }
      od.restore();
    }
    od.save();
    od.shadowColor='#100b06';
    od.shadowBlur=14;
    od.shadowOffsetY=4;
    text(title,pad,baseline(title,titleSize,600),titleSize,titleWidth);
    if (st.gunGroup) text(st.gunGroup,pad,groupY,53,PW-2*pad,cream,'left',500);
    if (st.gunModel) text(st.gunModel,pad,modelY,51,PW-2*pad,cream,'left',500,true);
    for (const {tag,x,y,w} of chips) {
      box(x,y,w,84,14,'#100c09a6');
      text(tag,x+w/2,y+60,50,w-30,cream,'center',500);
    }
    od.restore();
    od.drawImage(IMAGES.damage_bullet_color,x-98,titleTop-6,85,85);
    text(dmg,x,baseline(dmg,68,600),68,dw);
    text('直接伤害',x-115,baseline('直接伤害',53,500),53,255,muted,'right',500);
    box(PW-405,top-180,430,180,18,'#100d0bc9');
    text('有效射程',PW-200,top-117,46,340,muted,'center',500);
    text(st.gunRange||'—',PW-200,top-33,68,345,cream,'center');
    const attr=[st.gunAttr,st.gunGrip].filter(Boolean).join('  /  ');
    if (rows.length) text(attr,pad,top-43,57,PW-pad-440,cream,'left',500);
    od.fillStyle='#291a0f78';
    od.fillRect(0,top,PW,PH-top);
    od.fillStyle='#ffcc881a';
    od.fillRect(0,top,PW,PH-top);
    if (!rows.length) text(attr,pad,top+108,68,PW-2*pad);
    if (two) {
      od.fillStyle='#ffdeb93d';
      od.fillRect(PW/2-1,top+45,2,PH-top-90);
    }
    od.textAlign='left';
    columns.forEach((column,col)=>{
      const x=pad+col*(width+78);
      const used=column.reduce((sum,r)=>sum+r.h,0);
      const extra=Math.max(0,(PH-top-used-36)/Math.max(1,column.length));
      let y=top+18;
      column.forEach(({lines,h},i)=>{
        if (i) { od.fillStyle='#ffdeb939';od.fillRect(x,y,width,2); }
        const start=y+(h+extra-lines.length*lineH)/2;
        drawLines(od,lines,x,start,lineH,cream,'#ffcf81',{font:f,boldFont:bf});
        y+=h+extra;
      });
    });
    endPaper(ctx,od,st,null);
    return {overflow,k};
  }

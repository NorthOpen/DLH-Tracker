/* 卡库保存原始 JSON。出场时复制，资源变化只记在桌面人物上。 */
const HostCards = (() => {
  const types = {
    enemy:['标准','重击者','集群','首领','杂兵','远程','潜伏者','社交','独行','辅助'],
    environment:['探索','社交','穿越','事件']
  };
  const labels = {enemy:'敌人卡',environment:'环境卡'};
  const image = src => typeof src === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(src);
  const color = s => typeof s === 'string' && /^#[\da-f]{6}$/i.test(s);
  const kind = card => card.isNPC === false || card.tendencies !== undefined || card.enemies !== undefined ||
    card.impulses !== undefined || card.potentialAdversaries !== undefined ? 'environment' : 'enemy';
  function blank(key) {
    const base = {
      isNPC:key==='enemy',name:'',rank:'1',type:types[key][0],description:'',difficulty:'12',
      source:'自制',traits:[],decoratorColor:key==='enemy'?'#8a1c1c':'#1c538a',
      highlightBgColor:'#852020',highlightTextColor:'#ffffff'
    };
    return Object.assign(base,key === 'enemy' ? {
      motivation:'',threshold:'5/10',health:'4',stress:'3',weaponName:'',weaponRange:'近战',attackBonus:'1',
      damageDice:'1d6+2',damageType:'物理',experiences:[],specialTraits:[],imageSrc:'about:blank',imageTransform:'',
      imageSettings:{width:'150',height:'150',shape:'circle',hideBorder:false}
    } : {nameEn:'',tendencies:'',enemies:'',imageSettings:{src:'',width:'350',height:'350',transform:'',hideBorder:false}});
  }
  function forEdit(card) {
    const c = structuredClone(card);
    if (kind(c) !== 'environment') return c;
    // 旧版环境沿用敌人的头像和特性。只升级工作副本，原存档在保存前保持不变。
    c.isNPC = false;
    c.nameEn ??= '';
    c.tendencies ??= c.impulses ?? '';
    c.enemies ??= c.potentialAdversaries?.join('、') ?? '';
    const s = c.imageSettings ??= {};
    if (s.src == null) {
      s.src = image(c.imageSrc) ? c.imageSrc : '';
      s.width = s.height = '350';
      delete s.shape;
    }
    s.transform ??= c.imageTransform ?? '';
    s.hideBorder ??= false;
    s.width ??= '350';
    s.height ??= '350';
    for (const key of ['impulses','potentialAdversaries','imageSrc','imageTransform']) delete c[key];
    if (!c.specialTraits?.length) delete c.specialTraits;
    c.traits ??= [];
    for (const t of [...c.traits,...(c.specialTraits || [])]) {
      if (t.type == null) {
        const prefix = t.desc.match(/^(被动|动作|行动|反应)[：:]\s*/);
        t.type = prefix?.[1] || '';
        if (prefix) t.desc = t.desc.slice(prefix[0].length);
      }
      t.qs ??= t.flavor ?? '';
      t.fear ??= false;
      t.cost ??= t.fear ? '1' : '0';
      delete t.flavor;
    }
    return c;
  }
  function validate(card,expected) {
    const fail = msg => { throw Error(msg); };
    const list = a => Array.isArray(a) && a.every(s=>typeof s === 'string');
    if (!card || Array.isArray(card) || typeof card !== 'object') fail('请选择敌人卡或环境卡 JSON');
    const key = kind(card);
    if (expected && expected !== key) fail('卡片类别不匹配');
    if (typeof card.name !== 'string' || !card.name.trim() || card.name.length>36) fail('卡名需为 1 至 36 个字符');
    if (!/^[1-4]$/.test(String(card.rank)) || typeof card.type !== 'string' || !card.type.trim()) fail('请填写位阶与类型');
    const number = (val,min) => ['string','number'].includes(typeof val) && /^\d{1,3}$/.test(val) && +val>=min;
    if (!number(card.difficulty,0)) fail('难度需为 0 至 999 的整数');
    if (key === 'enemy') {
      if (!number(card.health,1) || !number(card.stress,0)) fail('生命应为 1 至 999，压力应为 0 至 999');
      if (card.experiences != null && !list(card.experiences)) fail('经历应为文本列表');
      if (card.attackBonus != null && !/^[+-]?\d{1,3}$/.test(String(card.attackBonus))) fail('攻击加值应为整数');
      const limits = String(card.threshold ?? '').match(/^\s*(\d+)\s*[/／]\s*(\d+)\s*$/);
      if (limits && +limits[1] > +limits[2]) fail('重伤阈值不能高于严重伤害阈值');
    } else {
      if (!list(card.potentialAdversaries ?? [])) fail('潜在敌人应为名称列表');
      for (const k of ['nameEn','tendencies','enemies']) {
        if (card[k] != null && typeof card[k] !== 'string') fail('环境字段格式无效 · '+k);
      }
    }
    for (const k of ['traits','specialTraits']) {
      if (card[k] == null) continue;
      if (!Array.isArray(card[k]) || !card[k].every(t=>t && typeof t.name === 'string' && typeof t.desc === 'string' &&
        (t.flavor == null || typeof t.flavor === 'string'))) fail('特性应包含名称和描述');
      if (key === 'environment') for (const t of card[k]) {
        if ((t.type != null && typeof t.type !== 'string') || (t.qs != null && typeof t.qs !== 'string')) fail('特性类别和提问应为文本');
        if (t.fear != null && typeof t.fear !== 'boolean') fail('请检查特性的恐惧点设置');
        if (t.cost != null && !number(t.cost,0)) fail('恐惧点消耗需为 0 至 999 的整数');
      }
    }
    for (const k of ['description','motivation','impulses','threshold','weaponName','weaponRange','damageType','damageDice','source','imageTransform']) {
      if (card[k] != null && typeof card[k] !== 'string') fail('字段格式无效 · '+k);
    }
    const s = card.imageSettings;
    if (s != null && (typeof s !== 'object' || Array.isArray(s))) fail('图片设置无效');
    if (key === 'environment' && s?.transform != null && typeof s.transform !== 'string') fail('请检查场景照片的取景参数');
    for (const src of [card.imageSrc,s?.src]) {
      if (src != null && src !== '' && src !== 'about:blank' && !image(src)) fail('请使用内嵌的 PNG、JPEG 或 WebP 图片');
    }
    for (const k of ['decoratorColor','highlightBgColor','highlightTextColor']) if (card[k] && !color(card[k])) fail('请选择有效的六位颜色');
    return key;
  }
  function fromActor(p) {
    const c = structuredClone(p.adversary || blank('enemy'));
    c.name = p.name;
    c.health = String(p.values[0][1]);
    c.stress = String(p.values[2][1]);
    c.imageSrc = p.art || 'about:blank';
    return c;
  }
  function assign(person,card,fresh) {
    const picture = image(card.imageSrc) ? card.imageSrc : '';
    if (picture !== person.art) Object.assign(person,{art:picture,zoom:100,x:50,y:50,fit:false});
    person.name = card.name;
    person.adversary = structuredClone(card);
    const hp = +card.health, stress = +card.stress;
    const [life,,strain] = person.values;
    person.values[0] = [fresh ? hp : Campaign.clamp(hp-(life[1]-life[0]),0,hp),hp];
    person.values[2] = [fresh ? 0 : Math.min(stress,strain[0]),stress];
    return person;
  }
  function merge(base,incoming) {
    const result = [...base];
    for (const item of incoming) {
      const old = result.find(c=>c.id === item.id);
      if (!old) result.push(item);
      else if (JSON.stringify(old.card) !== JSON.stringify(item.card))
        result.push({...item,id:crypto.randomUUID()});
    }
    return result;
  }
  return {types,labels,blank,kind,validate,forEdit,fromActor,assign,merge,image,color};
})();

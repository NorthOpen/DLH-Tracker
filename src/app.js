/* ============================================================
   DL 卡片制作器 — 渲染器 + 编辑器
   1500 × 2100 · Deadlock Wiki 装备卡（武器 / 元灵 / 活力）
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 资源（由构建脚本注入） ---------- */
  const IMG = window.__DL_ASSETS__ || {};
  const EQUIPMENT_ENABLED = false;
  const visibleCard = card => card && (EQUIPMENT_ENABLED || card.mode === 'dlh' || card.mode === 'gun');

  const CARD_W = 1500, CARD_H = 2100, MARGIN = 38;
  let MARGIN_NOW = MARGIN;
  let PW = CARD_W - MARGIN * 2, PH = CARD_H - MARGIN * 2;

  const THEMES = {
    weapon:   { cn: '武器', tag: '武器', en: 'Weapon',   bg: '#432d15', accent: '#e3b478', backer: 'backer_weapon',   header: 'header_weapon',   swatch: '#8a5a1e' },
    spirit:   { cn: '元灵', tag: '元灵', en: 'Spirit',   bg: '#392233', accent: '#b79ce8', backer: 'backer_spirit',   header: 'header_spirit',   swatch: '#6b4f8f' },
    vitality: { cn: '活力', tag: '活力', en: 'Vitality', bg: '#2a3416', accent: '#a3c973', backer: 'backer_vitality', header: 'header_vitality', swatch: '#4c6132' }
  };

  /* ---------- Deadlock Heart：Tier 档位与配色 ---------- */
  const TIERS = [
    { n: 1, color: '#C3CCD3' },
    { n: 2, color: '#6FD3A8' },
    { n: 3, color: '#6FA8F0' },
    { n: 4, color: '#B98CF0' },
    { n: 5, color: '#FFCE70' }
  ];
  /* DLH 标签：固定 “异锁” + 三选一后缀 */
  const DLH_KINDS = ['法术', '能力', '瞬间'];
  const effectIcons = {震慑:'stun',沉默:'silence',迟缓:'slow',隐形:'invisible'};
  const DLH_EFFECTS = {
    震慑: '陷入震慑的敌人被视为短暂的击晕或被压制。若正在执行动作或维持某项特性，该行动将会中断。当主持人下一次聚焦该敌人时，如果不额外消耗1点恐惧，只能消耗这次聚焦来解除震慑状态。',
    沉默: '陷入沉默的敌人体内的元灵回路被截断。若其正在施法或触发法术特性，该行动立即中断。在状态持续期间，该敌人无法使用任何法术、秘术、特殊能力或需要游戏主持人花费恐惧点触发的特性，仅能进行常规移动与物理攻击。',
    迟缓: '陷入迟缓的敌人身如灌铅、移速骤降。在状态持续期间，该敌人无法使用任何冲锋、飞行、攀爬或传送特性；当它尝试移动时，移动距离缩短一个量级。',
    隐形: '敌人无法将处于隐形状态的角色选为单体攻击或特性的目标。当你主动发起攻击或施法时，给予你隐形的效应结束。若你在隐形期间受到范围伤害，你的轮廓会短暂暴露，直至你转移至新的位置。'
  };
  function dlhEffects(card) {
    const selected = card.dlhEffects;
    return Object.keys(DLH_EFFECTS).filter(name => Array.isArray(selected) && selected.includes(name));
  }

  function normalizeDLH(c) {
    const parts = String(c.dlhTags || '').split('｜').map(x => x.trim()).filter(Boolean);
    const fromTags = parts.filter(x => DLH_KINDS.indexOf(x) >= 0)[0];
    if (fromTags) c.dlhKind = fromTags;
    else if (DLH_KINDS.indexOf(c.dlhKind) < 0) c.dlhKind = '法术';
    c.dlhTags = '异锁｜' + c.dlhKind;
    c.dlhEffects = dlhEffects(c);
    return c;
  }

  function tierLabel(n, short = false) {
    return Number(n) === 5 ? 'Legendary' : (short ? 'T' : 'Tier ') + n;
  }

  const themeSymbol = key => IMG['shop_icon_' + key];
  function themeIcon(key) {
    return `<span class="shop-icon" aria-hidden="true" style="--icon:url(${themeSymbol(key)})"></span>`;
  }

  function tierColor(n) {
    const i = Math.max(1, Math.min(5, parseInt(n, 10) || 1)) - 1;
    return TIERS[i].color;
  }

  const RARITIES = [
    { text: 'Legendary', color: '#FFD277' },
    { text: 'Epic',      color: '#C89BFF' },
    { text: 'Rare',      color: '#6EC3FF' },
    { text: 'Uncommon',  color: '#8CE68C' },
    { text: 'Common',    color: '#C6C6C6' }
  ];

  const ICON_DEFS = [
    { k: 'cooldown',       n: '冷却',     src: 'icon_cooldown' },
    { k: 'charges',        n: '充能',     src: 'attr_MaxChargesIncrease' },
    { k: 'duration',       n: '持续',     src: 'attr_TechDuration' },
    { k: 'range',          n: '范围',     src: 'attr_TechRange' },
    { k: 'firerate',       n: '攻速',     src: 'attr_FireRate' },
    { k: 'clip',           n: '弹夹',     src: 'attr_ClipSize' },
    { k: 'reload',         n: '装填',     src: 'attr_ReloadTime' },
    { k: 'bulletspeed',    n: '弹速',     src: 'attr_BulletSpeed' },
    { k: 'crit',           n: '暴伤',     src: 'attr_CritDamageReceivedScale' },
    { k: 'bulletlifesteal',n: '子弹吸血', src: 'attr_BulletLifesteal' },
    { k: 'spiritlifesteal',n: '灵吸',     src: 'attr_SpiritLifesteal' },
    { k: 'chargecd',       n: '充能间隔', src: 'attr_TechCooldownBetweenChargeUses' }
  ];
  const ICON_SRC = {};
  ICON_DEFS.forEach(d => { ICON_SRC[d.k] = d.src; });

  /* ---------- 预设图标（装备图标库，按类型分组） ---------- */
  const PRESETS = (window.__DL_ICON_LIST__ || []).slice();
  const PRESET_BY_KEY = {};
  PRESETS.forEach(p => { PRESET_BY_KEY[p.k] = p; });
  function presetsOf(type) {
    return PRESETS.filter(p => p.t === type);
  }
  function isPreset(key) {
    return !!PRESET_BY_KEY[key];
  }
  /* 按主题切换时使用的默认图标 */
  const DEFAULT_PRESET = {
    weapon: 'p_weapon_runed_gauntlets',
    spirit: 'p_spirit_omnicharge_signet',
    vitality: 'p_vitality_eternal_gift'
  };
  function defaultIconFor(type) {
    const k = DEFAULT_PRESET[type];
    if (k && PRESET_BY_KEY[k]) return k;
    const list = presetsOf(type);
    return list.length ? list[0].k : '';
  }

  /* ---------- 颜色令牌（对齐 wiki CSS 变量） ---------- */
  const C = {
    offWhite: '#FFEFD7',
    chalk: '#FFFFFF',
    offBlack: '#10130D',
    silvered: '#C6C6C6',
    descText: '#CDCDCD',
    descHigh: '#F8F8F8'
  };

  /* =========================================================
     状态
     ========================================================= */
  function newBlock(kind) {
    return {
      kind: kind || 'passive',
      cooldown: '',
      cdIcon: 'cooldown',
      desc: '',
      boxes: []
    };
  }
  function newBox() { return { icon: 'cooldown', value: '', label: '' }; }

  function defaultState() {
    return {
      theme: 'weapon',
      title: '',
      iconSrc: '',
      iconByTheme: {},
      iconFollow: true,
      iconLocked: false,
      rarityText: 'Legendary',
      rarityColor: '#FFD277',
      badgeText: '',
      badgeColor: '#3FDCFF',
      stats: [],
      blocks: [],
      codename: '',
      showType: true,
      typeText: '',
      cjkFont: 'SGH',
      density: 1,
      fullBleed: false,
      autoFit: true,

      /* ---- Deadlock Heart ---- */
      mode: 'wiki',
      dlhTier: 1,
      dlhKind: '法术',
      dlhTags: '异锁｜法术',
      dlhEn: '',
      dlhEffects: [],
      dlhBody: ''
    };
  }

  let state = defaultState();

  /* =========================================================
     字体与图片
     ========================================================= */
  const FONT_SETS = {
    SGH: { name: 'SGH', cn: '标准黑体' },
    SGHR: { name: 'SGHR', cn: '圆黑体' }
  };

  function cjk() { return (FONT_SETS[state.cjkFont] || FONT_SETS.SGH).name; }
  function font(size, weight, italic) {
    return (italic ? 'italic ' : '') + weight + ' ' + size.toFixed(2) + 'px "Oracle", "' + cjk() + '", sans-serif';
  }

  const _meas = document.createElement('canvas').getContext('2d');
  const _wc = new Map();
  function tw(f, s) {
    const key = f + '\u0001' + s;
    let v = _wc.get(key);
    if (v === undefined) { _meas.font = f; v = _meas.measureText(s).width; _wc.set(key, v); }
    return v;
  }
  const _fsz = new Map();
  function fontSizeOf(f) {
    let v = _fsz.get(f);
    if (v === undefined) {
      const m = /(\d+(?:\.\d+)?)px/.exec(f);
      v = m ? parseFloat(m[1]) : 16;
      _fsz.set(f, v);
    }
    return v;
  }
  const _inkc = new Map();
  /* 文字实际墨迹的左缘偏移：用于让中英文首字在视觉上真正对齐 */
  function inkLeft(f, str) {
    if (!str) return 0;
    const key = 'ink|' + f + '|' + str;
    let v = _inkc.get(key);
    if (v === undefined) {
      _meas.font = f;
      const m = _meas.measureText(str);
      v = typeof m.actualBoundingBoxLeft === 'number' ? m.actualBoundingBoxLeft : 0;
      _inkc.set(key, v);
    }
    return v;
  }

  const _mtc = new Map();
  function metrics(f) {
    let m = _mtc.get(f);
    if (!m) {
      _meas.font = f;
      const t = _meas.measureText('Hg中');
      const asc = (t.fontBoundingBoxAscent !== undefined && t.fontBoundingBoxAscent) || t.actualBoundingBoxAscent || 0.8 * parseFloat(f.split(' ')[1]);
      const desc = (t.fontBoundingBoxDescent !== undefined && t.fontBoundingBoxDescent) || 0.2 * parseFloat(f.split(' ')[1]);
      m = { asc: asc, desc: desc };
      _mtc.set(f, m);
    }
    return m;
  }

  const IS_CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/;
  const NO_START = '，。、；：？！）」』】》〉…～·,.;:?!)]}%‰°';

  function tokens(str) {
    const runs = [];
    let bold = false, buf = '';
    for (let i = 0; i < str.length; i++) {
      if (str[i] === '*' && str[i + 1] === '*') {
        if (buf) runs.push({ t: buf, b: bold });
        buf = ''; bold = !bold; i++; continue;
      }
      buf += str[i];
    }
    if (buf) runs.push({ t: buf, b: bold });

    const toks = [];
    for (const r of runs) {
      let i = 0; const s = r.t;
      while (i < s.length) {
        const c = s[i];
        if (c === '\n') { toks.push({ t: '\n', b: r.b }); i++; }
        else if (c === ' ') {
          let j = i; while (j < s.length && s[j] === ' ') j++;
          toks.push({ t: s.slice(i, j), b: r.b, sp: true }); i = j;
        } else if (IS_CJK.test(c)) { toks.push({ t: c, b: r.b }); i++; }
        else {
          let j = i;
          while (j < s.length && s[j] !== ' ' && s[j] !== '\n' && !IS_CJK.test(s[j])) j++;
          toks.push({ t: s.slice(i, j), b: r.b }); i = j;
        }
      }
    }
    return toks;
  }

  function wrap(str, f, bf, maxW) {
    const toks = tokens(String(str == null ? '' : str));
    const lines = [];
    let cur = [], curW = 0;
    const flush = () => { if (cur.length) lines.push({ toks: cur, w: curW }); cur = []; curW = 0; };
    for (const tk of toks) {
      if (tk.t === '\n') { flush(); continue; }
      const tf = tk.b ? bf : f;
      const w = tw(tf, tk.t);
      if (!cur.length && tk.sp) continue;
      if (curW + w > maxW && cur.length) {
        if (NO_START.indexOf(tk.t[0]) >= 0) { cur.push({ t: tk.t, f: tf, w: w }); curW += w; flush(); continue; }
        flush();
        if (tk.sp) continue;
      }
      cur.push({ t: tk.t, f: tf, w: w });
      curW += w;
    }
    flush();
    if (!lines.length) lines.push({ toks: [], w: 0 });
    return lines;
  }

  function drawLines(ctx, lines, x, yTop, lineH, color, boldColor, opt) {
    opt = opt || {};
    const align = opt.align || 'left';
    const boxW = opt.boxW || 0;
    const f = opt.font || font(lineH * 0.74, 500);
    const mt = metrics(f);
    let lineTop = yTop;
    for (const ln of lines) {
      const base = lineTop + (lineH - (mt.asc + mt.desc)) / 2 + mt.asc;
      if (opt.shadow) {
        ctx.save();
        ctx.fillStyle = opt.shadow;
        let sx = align === 'center' ? x + (boxW - ln.w) / 2 : x;
        ctx.fillText('', sx, base);
        ctx.restore();
      }
      let dx = align === 'center' ? x + (boxW - ln.w) / 2 : (align === 'right' ? x + boxW - ln.w : x);
      for (const s of ln.toks) {
        ctx.font = s.f;
        const isBold = s.f === opt.boldFont;
        ctx.fillStyle = isBold ? (boldColor || color) : color;
        ctx.fillText(s.t, dx, base);
        /* 中文字体没有独立的粗体字面，用极细描边模拟加粗 */
        if (isBold && IS_CJK.test(s.t)) {
          const sz = fontSizeOf(s.f);
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = sz * 0.03;
          ctx.lineJoin = 'round';
          ctx.strokeText(s.t, dx, base);
        }
        dx += s.w;
      }
      lineTop += lineH;
    }
  }

  /* ---------- 图片 ---------- */
  const IMAGES = Object.create(null);
  const pendingImages = new Map();
  function loadImage(key) {
    if (IMAGES[key] || !key || !Object.hasOwn(IMG,key)) return Promise.resolve(IMAGES[key]);
    if (!pendingImages.has(key)) {
      const job = new Promise(resolve => {
        const im = new Image();
        im.onload = () => { IMAGES[key] = im; resolve(im); };
        im.onerror = () => resolve(null);
        im.src = IMG[key];
      });
      pendingImages.set(key,job);
      job.then(() => pendingImages.delete(key));
    }
    return pendingImages.get(key);
  }

  let artworkReady;
  function loadImages() {
    const keys = Object.values(THEMES).flatMap(t => [t.header,t.backer,'type_' + t.en]);
    return Promise.all([...keys, ...Object.values(ICON_SRC), 'weapon_panel_bg', 'damage_bullet_color'].map(loadImage));
  }

  /* 预设图标懒加载：用到哪张解码哪张，解码完再重绘一次 */
  function ensureIconImg(key) {
    if (!key) return null;
    if (IMAGES[key]) return IMAGES[key];
    loadImage(key).then(im => {
      if (im && cardImage(state) === key) requestPreview();
    });
    return null;
  }

  const _tintCache = new Map();
  function tintedIcon(srcKey, color, size) {
    const key = srcKey + '|' + color + '|' + size;
    if (_tintCache.has(key)) return _tintCache.get(key);
    const im = IMAGES[srcKey];
    if (!im) return null;
    const d = Math.max(8, Math.round(size));
    const cv = document.createElement('canvas');
    cv.width = d; cv.height = d;
    const c = cv.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(im, 0, 0, d, d);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, d, d);
    _tintCache.set(key, cv);
    return cv;
  }

  /* =========================================================
     布局 + 绘制
     ========================================================= */
  const DESIGN_DENSITY = 1.0;

  function buildLayout(st, k) {
    const S = (PW / 450) * DESIGN_DENSITY * k;
    const fs = 14.5 * S;
    const lh = 1.36;
    const lineH = fs * lh;
    const PADX = 20 * S;
    const contentW = PW - PADX * 2;
    const fBody = font(fs, 500);
    const fBodyHi = font(fs, 600);

    const HEADER_H = 110 * S;
    const ICON = 74 * S;
    const items = [];

    /* ---- 基础属性行 ---- */
    let y = HEADER_H + 16 * S;
    let statCount = 0;
    st.stats.forEach((txt, i) => {
      if (!String(txt || '').trim()) return;
      statCount++;
      const lines = wrap(txt, fBody, fBodyHi, contentW);
      const h = lines.length * lineH + 8 * S;
      items.push({
        y: y, h: h, y0: y, flex: i === st.stats.length - 1, gapFactor: 0.55,
        draw: (ctx, py) => {
          drawLines(ctx, lines, PADX, py + 4 * S, lineH, C.descText, C.descHigh, { font: fBody, boldFont: fBodyHi });
        }
      });
      y += h + 3 * S;
    });
    if (statCount) y += 7 * S;

    /* ---- 被动 / 主动块 ---- */
    const bandH = 32 * S;
    const boxMinH = 72 * S;
    const boxGap = 2 * S;

    st.blocks.forEach((blk, bi) => {
      const descLines = wrap(blk.desc || '', fBody, fBodyHi, contentW);
      const descH = descLines.length * lineH + 10 * S;

      /* 数值盒 */
      let boxH = 0;
      const nB = blk.boxes.length;
      const boxW = nB > 1 ? (contentW - boxGap * (nB - 1)) / nB : contentW;
      const innerW = boxW - 14 * S;
      const fVal = font(fs, 600);
      const fLab = font(fs, 500);
      const valH = fs * 1.25;
      const labLines = [];
      let maxLabLines = 1;
      let labScale = 1;
      blk.boxes.forEach(b => {
        let ls = wrap(b.label || '', fLab, fLab, innerW);
        if (ls.length > 1 && String(b.label || '').length) {
          /* 单行放不下则逐步缩小字号，最多缩到 78% */
          for (let s = 0.97; s >= 0.78; s -= 0.03) {
            const f2 = font(fs * s, 500);
            const l2 = wrap(b.label, f2, f2, innerW);
            if (l2.length === 1) { ls = l2; labScale = Math.min(labScale, s); break; }
          }
        }
        labLines.push(ls);
        maxLabLines = Math.max(maxLabLines, ls.length);
      });
      if (nB) boxH = Math.max(boxMinH, 8 * S + valH + maxLabLines * fs * 1.3 + 8 * S);

      const totalH = bandH + descH + (nB ? boxH + 5 * S : 0);
      const isLast = bi === st.blocks.length - 1;
      const active = blk.kind === 'active';

      items.push({
        y: y, h: totalH, flex: true,
        draw: (ctx, py) => {
          const yy = py;
          /* 标题条 */
          ctx.fillStyle = active ? 'rgba(16,19,13,0.667)' : 'rgba(16,19,13,0.565)';
          ctx.fillRect(PADX, yy, contentW, bandH);
          const fBand = font(fs, 600);
          const mt = metrics(fBand);
          const baseB = yy + (bandH - (mt.asc + mt.desc)) / 2 + mt.asc;
          ctx.save();
          if (!active) ctx.globalAlpha = 0.5;
          ctx.fillStyle = C.offWhite;
          ctx.textAlign = 'left';
          const label = active ? 'Active' : 'Passive';
          ctx.font = active ? fBand : font(fs, 600, true);
          ctx.fillText(label, PADX + 8 * S, baseB);
          ctx.restore();

          /* 冷却药丸 */
          const cd = String(blk.cooldown || '').trim();
          if (cd) {
            const icoS = 22 * S;
            const fCd = font(16 * S, 600);
            const cdW = tw(fCd, cd);
            const padY = 20 * S;
            const pillW = padY * 2 + icoS + 4 * S + cdW;
            const px = PW - PADX - pillW;
            ctx.fillStyle = C.offBlack;
            ctx.fillRect(px, yy, pillW, bandH);
            const ico = tintedIcon(ICON_SRC[blk.cdIcon] || 'icon_cooldown', (THEMES[st.theme] || THEMES.weapon).accent, icoS);
            if (ico) ctx.drawImage(ico, px + padY, yy + (bandH - icoS) / 2, icoS, icoS);
            ctx.font = fCd;
            ctx.fillStyle = C.chalk;
            const m2 = metrics(fCd);
            ctx.fillText(cd, px + padY + icoS + 4 * S, yy + (bandH - (m2.asc + m2.desc)) / 2 + m2.asc);
          }

          /* 描述 */
          drawLines(ctx, descLines, PADX, yy + bandH + 5 * S, lineH, C.descText, C.descHigh,
            { font: fBody, boldFont: fBodyHi });

          /* 数值盒 */
          if (nB) {
            const by = yy + bandH + descH + 5 * S;
            ctx.fillStyle = 'rgba(0,0,0,0.376)';
            for (let i = 0; i < nB; i++) {
              const bx = PADX + i * (boxW + boxGap);
              ctx.fillRect(bx, by, boxW, boxH);
            }
            const accent = (THEMES[st.theme] || THEMES.weapon).accent;
            const labAreaH = maxLabLines * fs * 1.3;
            for (let i = 0; i < nB; i++) {
              const b = blk.boxes[i];
              const bx = PADX + i * (boxW + boxGap);
              const labLs = labLines[i];
              const blockH = valH + labAreaH;
              const cy = by + (boxH - blockH) / 2;

              /* 值行（可能带图标）*/
              const val = String(b.value || '');
              const icoK = b.icon && ICON_SRC[b.icon];
              const icoS = 20 * S;
              const gapI = 5 * S;
              let vw = tw(fVal, val);
              const hasIco = !!(icoK && IMAGES[icoK]);
              const totalW = vw + (hasIco ? icoS + gapI : 0);
              let vx = bx + (boxW - totalW) / 2;
              const mtV = metrics(fVal);
              const vBase = cy + (valH - (mtV.asc + mtV.desc)) / 2 + mtV.asc;
              if (hasIco) {
                const ico = tintedIcon(icoK, accent, icoS);
                if (ico) ctx.drawImage(ico, vx, cy + (valH - icoS) / 2, icoS, icoS);
                vx += icoS + gapI;
              }
              ctx.font = fVal;
              ctx.fillStyle = C.chalk;
              ctx.textAlign = 'left';
              ctx.fillText(val, vx, vBase);

              /* 标签 */
              const labOff = (labAreaH - labLs.length * fs * 1.3) / 2;
              drawLines(ctx, labLs, bx, cy + valH + labOff, fs * 1.3, C.descText, C.descHigh,
                { font: font(fs * labScale, 500), boldFont: font(fs * labScale, 600), align: 'center', boxW: boxW });
            }
          }
        }
      });
      y += totalH + 10 * S;
    });

    /* ---- 页脚（开发代号）---- */
    const fCode = font(14.5 * S * 0.95, 500);
    const codeLines = wrap(st.codename || '', fCode, font(14.5 * S * 0.95, 600), contentW);
    const codeH = codeLines.length * 14.5 * S * 0.95 * 1.3;
    const footerY = PH - 26 * S - codeH;

    /* ---- 弹性分布 ---- */
    const bodyTop = HEADER_H + 16 * S;
    const contentBottom = items.length ? items[items.length - 1].y + items[items.length - 1].h : HEADER_H;
    let slack = footerY - 14 * S - contentBottom;
    if (slack > 0) {
      const flexItems = items.filter(it => it.flex);
      let wSum = 0;
      for (const it of flexItems) wSum += (it.gapFactor === undefined ? 1 : it.gapFactor);
      wSum = Math.max(0.001, wSum);
      const maxGap = 42 * S;
      const add = Math.min(slack / wSum, maxGap);
      if (add > 0) {
        let acc = 0;
        for (const it of items) {
          it.y += acc;
          if (it.flex) acc += add * (it.gapFactor === undefined ? 1 : it.gapFactor);
        }
        slack -= add * wSum;
      }
      if (slack > 0) {
        const topShift = Math.min(slack * 0.5, 18 * S);
        for (const it of items) it.y += topShift;
      }
    }

    return {
      S: S, fs: fs, lineH: lineH, PADX: PADX, contentW: contentW,
      HEADER_H: HEADER_H, ICON: ICON, footerY: footerY, codeLines: codeLines, codeH: codeH,
      fCode: fCode, items: items, bodyTop: bodyTop,
      contentBottom: items.length ? items[items.length - 1].y + items[items.length - 1].h : bodyTop,
      overflow: (items.length ? items[items.length - 1].y + items[items.length - 1].h : 0) > footerY - 8 * S
    };
  }

  /* ---------- 卡片绘制 ---------- */
  const off = document.createElement('canvas');
  off.width = CARD_W; off.height = CARD_H;
  const octx = off.getContext('2d');

  function paintWiki(ctx, st) {
    const theme = THEMES[st.theme] || THEMES.weapon;
    const od = octx;
    MARGIN_NOW = st.fullBleed ? 0 : MARGIN;
    PW = CARD_W - MARGIN_NOW * 2;
    PH = CARD_H - MARGIN_NOW * 2;
    od.setTransform(1, 0, 0, 1, 0, 0);
    od.clearRect(0, 0, CARD_W, CARD_H);
    od.save();
    od.translate(MARGIN_NOW, MARGIN_NOW);

    /* 纸张：底色 + 纹理 */
    const backer = beginPaper(od, theme);

    /* 自动缩放求 k：内容少则放大填充，内容多则缩小 */
    function fit() {
      let k = 1, L = buildLayout(st, 1);
      if (!st.autoFit) return { k: 1, L: L };
      for (let i = 0; i < 8; i++) {
        const avail = L.footerY - 12 * L.S - L.bodyTop;
        const used = Math.max(1, L.contentBottom - L.bodyTop);
        let r = k * (avail / used);
        r = Math.max(0.60, Math.min(1.12, r));
        if (Math.abs(r - k) < 0.015) break;
        k = r;
        L = buildLayout(st, k);
      }
      return { k: k, L: L };
    }
    const fitRes = fit();
    let L = fitRes.L;
    let k = fitRes.k;
    const density = Math.max(0.7, Math.min(1.3, Number(st.density) || 1));
    if (Math.abs(density - 1) > 0.001) {
      k = Math.max(0.55, k * density);
      L = buildLayout(st, k);
    }

    const S = L.S;

    /* ---- 页眉 ---- */
    const ovg = od.createLinearGradient(0, 0, 0, L.HEADER_H);
    ovg.addColorStop(0, 'rgba(16,19,13,0.30)');
    ovg.addColorStop(0.55, 'rgba(16,19,13,0.26)');
    ovg.addColorStop(1, 'rgba(16,19,13,0)');
    od.fillStyle = ovg;
    od.fillRect(0, 0, PW, L.HEADER_H);
    const hdr = IMAGES[theme.header];
    if (hdr) drawHeaderArt(od, hdr, PW, L.HEADER_H);

    /* 图标 */
    const icoX = 25 * S, icoY = (L.HEADER_H - L.ICON) / 2;
    const iconImg = st.iconSrc ? (IMAGES[st.iconSrc] || ensureIconImg(st.iconSrc)) : null;
    if (iconImg) {
      od.save();
      od.beginPath();
      roundRect(od, icoX, icoY, L.ICON, L.ICON, 3 * S);
      od.clip();
      od.drawImage(iconImg, icoX, icoY, L.ICON, L.ICON);
      od.restore();
    } else {
      od.fillStyle = 'rgba(0,0,0,0.25)';
      od.fillRect(icoX, icoY, L.ICON, L.ICON);
    }

    /* 标题 */
    const titleX = icoX + L.ICON + 22 * S;

    /* 类型标签（右上角，呼应 wiki 正文里的 “Weapon Item”） */
    let chipW = 0;
    const typeName = String(st.typeText || '').trim() || (theme.en + ' Item');
    const fsTy = 13 * S;
    const fTy = font(fsTy, 600);
    if (st.showType !== false) {
      od.save();
      od.font = fTy;
      if (od.letterSpacing !== undefined) od.letterSpacing = (fsTy * 0.14) + 'px';
      chipW = 22 * S + 10 * S + od.measureText(typeName.toUpperCase()).width;
      if (od.letterSpacing !== undefined) od.letterSpacing = '0px';
      od.restore();
    }

    /* 角标尺寸（若启用则占用右上角，标题需要避让） */
    const badgeTxt = String(st.badgeText || '').trim().toUpperCase();
    const fsB = 12 * S;
    const fB = font(fsB, 600);
    let badgeW = 0;
    if (badgeTxt) {
      od.save();
      od.font = fB;
      badgeW = od.measureText(badgeTxt).width * 1.06;
      od.restore();
    }

    const titleMaxW = PW - titleX - 40 * S - (badgeW ? badgeW + 22 * S : 0);
    const fsR = 16 * S;
    const fRar = font(fsR, 600);
    const rarLines = st.rarityText ? wrap(st.rarityText.toUpperCase(), fRar, fRar, titleMaxW) : [];
    const rarLH = fsR * 1.3;
    const rarBlockH = rarLines.length ? 10 * S + rarLines.length * rarLH : 0;
    const maxTitleH = L.HEADER_H - 22 * S - rarBlockH;

    /* 名称：最多两行，自动缩字号，避免压到页眉元素 */
    let fsT = 23 * S;
    let fTitle = font(fsT, 600);
    let titleLines = wrap(st.title || '', fTitle, fTitle, titleMaxW);
    for (let s = 0.97; s >= 0.62; s -= 0.035) {
      if (titleLines.length <= 2 && titleLines.length * fsT * 1.14 <= maxTitleH) break;
      fsT = 23 * S * s;
      fTitle = font(fsT, 600);
      titleLines = wrap(st.title || '', fTitle, fTitle, titleMaxW);
    }
    if (titleLines.length > 2) {
      titleLines = titleLines.slice(0, 2);
      const last = titleLines[1];
      let txt = last.toks.map(t => t.t).join('');
      const ell = '…';
      while (txt.length > 1 && tw(fTitle, txt + ell) > titleMaxW) txt = txt.slice(0, -1);
      titleLines[1] = { toks: [{ t: txt + ell, f: fTitle, w: tw(fTitle, txt + ell) }], w: tw(fTitle, txt + ell) };
    }
    const nameLH = fsT * 1.14;

    const groupH = titleLines.length * nameLH + (rarLines.length ? 10 * S + rarLines.length * rarLH : 0);
    let gy = icoY + (L.ICON - groupH) / 2;
    if (gy < 12 * S) gy = 12 * S;
    const titleTopY = gy;

    const mtT = metrics(fTitle);
    for (const ln of titleLines) {
      let dx = titleX;
      const base = gy + (nameLH - (mtT.asc + mtT.desc)) / 2 + mtT.asc;
      od.save();
      od.shadowColor = 'rgba(0,0,0,0.35)';
      od.shadowOffsetX = 2 * S; od.shadowOffsetY = 2 * S; od.shadowBlur = 3 * S;
      od.font = fTitle;
      od.fillStyle = C.offWhite;
      od.textAlign = 'left';
      od.fillText(ln.toks.map(t => t.t).join(''), dx, base);
      od.restore();
      gy += nameLH;
    }
    if (rarLines.length) {
      gy += 10 * S;
      const mtR = metrics(fRar);
      for (const ln of rarLines) {
        const base = gy + (rarLH - (mtR.asc + mtR.desc)) / 2 + mtR.asc;
        const txt = ln.toks.map(t => t.t).join('');
        od.save();
        od.font = fRar;
        od.textAlign = 'left';
        od.lineJoin = 'round';
        od.miterLimit = 2;
        if (od.letterSpacing !== undefined) od.letterSpacing = (fsR * 0.06) + 'px';
        od.strokeStyle = '#000';
        od.lineWidth = fsR * 0.24;
        od.strokeText(txt, titleX, base);
        od.shadowColor = 'rgba(0,0,0,0.75)';
        od.shadowBlur = fsR * 0.5;
        od.fillStyle = st.rarityColor || '#FFD277';
        od.fillText(txt, titleX, base);
        if (od.letterSpacing !== undefined) od.letterSpacing = '0px';
        od.restore();
        gy += rarLH;
      }
    }

    /* 角标（可选） */
    if (badgeTxt) {
      od.save();
      od.font = fB;
      od.textAlign = 'right';
      od.translate(PW - 24 * S, 40 * S);
      od.rotate(-3 * Math.PI / 180);
      od.lineJoin = 'round';
      od.strokeStyle = 'rgba(0,0,0,0.85)';
      od.lineWidth = fsB * 0.3;
      od.strokeText(badgeTxt, 0, 0);
      od.fillStyle = st.badgeColor || '#3FDCFF';
      od.fillText(badgeTxt, 0, 0);
      od.restore();
    }

    /* 类型标签（右上角，呼应 wiki 正文里的 “Weapon Item”） */
    if (chipW) {
      const icoW = 22 * S;
      const gapT = 10 * S;
      const tyX = PW - 26 * S - chipW;
      const tyY = L.HEADER_H - 26 * S - icoW * 0.5;
      const tIco = IMAGES['type_' + theme.en];
      od.save();
      od.font = fTy;
      if (tIco) od.drawImage(tIco, tyX, tyY - icoW / 2, icoW, icoW);
      if (od.letterSpacing !== undefined) od.letterSpacing = (fsTy * 0.14) + 'px';
      od.fillStyle = 'rgba(255,239,215,0.6)';
      od.textAlign = 'left';
      od.fillText(typeName.toUpperCase(), tyX + icoW + gapT, tyY + fsTy * 0.34);
      if (od.letterSpacing !== undefined) od.letterSpacing = '0px';
      od.restore();
    }

    /* ---- 内容（超长时在页脚上方干净裁切，而不是压住页脚） ---- */
    od.save();
    od.beginPath();
    od.rect(0, L.HEADER_H, PW, Math.max(1, L.footerY - 10 * S - L.HEADER_H));
    od.clip();
    for (const it of L.items) it.draw(od, it.y);
    od.restore();

    /* ---- 页脚 ---- */
    if (st.codename) {
      drawLines(od, L.codeLines, L.PADX, L.footerY, 14.5 * S * 0.95 * 1.3, C.silvered, C.descHigh,
        { font: L.fCode, boldFont: font(14.5 * S * 0.95, 600) });
    }

    /* ---- 纸张轮廓遮罩 + 阴影 ---- */
    endPaper(ctx, od, st, backer);

    return { overflow: L.overflow, k: k };
  }

  /* =========================================================
     纸张公共部分
     ========================================================= */
  function beginPaper(od, theme) {
    od.fillStyle = theme.bg;
    od.fillRect(0, 0, PW, PH);
    const backer = IMAGES[theme.backer];
    if (backer) od.drawImage(backer, 0, 0, PW, PH);
    return backer;
  }

  function endPaper(ctx, od, st, backer) {
    od.restore();
    if (backer) {
      od.globalCompositeOperation = 'destination-in';
      od.drawImage(backer, MARGIN_NOW, MARGIN_NOW, PW, PH);
      od.globalCompositeOperation = 'source-over';
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, off.width, off.height);
    if (BG_BLACK && !st.transparentPreview) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, off.width, off.height);
    }
    ctx.save();
    if (!st.fullBleed) {
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 46;
      ctx.shadowOffsetY = 10;
    }
    ctx.drawImage(off, 0, 0);
    ctx.restore();
  }

  function drawHeaderBand(od, theme, h) {
    const g = od.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(16,19,13,0.34)');
    g.addColorStop(0.58, 'rgba(16,19,13,0.28)');
    g.addColorStop(1, 'rgba(16,19,13,0)');
    od.fillStyle = g;
    od.fillRect(0, 0, PW, h);
    const hdr = IMAGES[theme.header];
    if (hdr) drawHeaderArt(od, hdr, PW, h);
  }

  /* =========================================================
     Deadlock Heart —— TRPG 风格卡
     ========================================================= */
  const NL = String.fromCharCode(10);

  function dlhParagraphs(body) {
    return String(body || '').split(NL + NL).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function dlhTagList(str) {
    return String(str || '').split('|').join('｜').split('｜')
      .map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function hexA(hex, a) {
    const h = String(hex || '#ffffff').replace('#', '');
    const n = parseInt(h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function paintDLH(ctx, st) {
    const theme = THEMES[st.theme] || THEMES.weapon;
    const od = octx;
    MARGIN_NOW = st.fullBleed ? 0 : MARGIN;
    PW = CARD_W - MARGIN_NOW * 2;
    PH = CARD_H - MARGIN_NOW * 2;
    od.setTransform(1, 0, 0, 1, 0, 0);
    od.clearRect(0, 0, CARD_W, CARD_H);
    od.save();
    od.translate(MARGIN_NOW, MARGIN_NOW);
    const backer = beginPaper(od, theme);

    const dens = Math.max(0.7, Math.min(1.3, Number(st.density) || 1));
    const kindNow = DLH_KINDS.indexOf(st.dlhKind) >= 0 ? st.dlhKind : '法术';
    const effects = dlhEffects(st);
    const tags = ['异锁', (theme.tag || theme.cn), kindNow];
    const tier = Math.max(1, Math.min(5, parseInt(st.dlhTier, 10) || 1));
    const tColor = tierColor(tier);
    /* 英文名：默认取所选图标的英文名，也可以手动覆盖 */
    /* 英文名：手填优先，否则取所选图标的英文名（只要选了图标就显示） */
    const enName = String(st.dlhEn || '').trim() ||
      (isPreset(st.iconSrc) ? PRESET_BY_KEY[st.iconSrc].n : '');

    function plan(k) {
      const base = PW / 450 * dens;
      const S = base * k;                 /* 页眉 / 方框 / 边距 */
      const Sb = base * Math.min(k, 1);   /* 正文：放大时不再跟着变大 */
      const HEADER_H = 110 * S;
      const PADX = 30 * S;
      const cw = PW - PADX * 2;
      const fsBody = 16.5 * Sb;
      const lhBody = fsBody * 1.66;
      const fB = font(fsBody, 500);
      const fBB = font(fsBody, 600);
      const paras = [];
      const chunks = dlhParagraphs(st.dlhBody);
      for (let i = 0; i < chunks.length; i++) {
        const t = chunks[i];
        const c0 = t.charAt(0);
        const bullet = (c0 === '-' || c0 === '·' || c0 === '•');
        const txt = bullet ? t.slice(1).trim() : t;
        paras.push({ bullet: bullet, lines: wrap(txt, fB, fBB, cw - (bullet ? 26 * Sb : 0)) });
      }
      let bodyH = 0;
      for (let i = 0; i < paras.length; i++) {
        bodyH += paras[i].lines.length * lhBody + (i ? 13 * Sb : 0);
      }
      const chipH = 34 * S;
      const metaRow = chipH + 24 * S;
      const codeH = !effects.length && st.codename ? 21 * S : 0;
      const footH = codeH + 34 * S;
      const noteSize = 12.5 * Sb, noteLH = noteSize * 1.46;
      const noteFont = font(noteSize, 500), noteBold = font(noteSize, 600);
      const notes = effects.map(name => wrap('**' + name + '：**' + DLH_EFFECTS[name], noteFont, noteBold, cw - noteSize));
      const noteH = notes.length ? 30 * Sb + (notes.length - 1) * 9 * Sb +
        notes.reduce((h, lines) => h + lines.length * noteLH, 0) : 0;
      const total = HEADER_H + 22 * S + metaRow + bodyH + noteH + footH;
      return { S: S, Sb: Sb, HEADER_H: HEADER_H, PADX: PADX, cw: cw, fsBody: fsBody, lhBody: lhBody,
               notes, noteH, noteLH, noteFont, noteBold,
               fB: fB, fBB: fBB, paras: paras, bodyH: bodyH, chipH: chipH, metaRow: metaRow,
               codeH: codeH, footH: footH, total: total };
    }

    let k = 1;
    let P = plan(1);
    if (st.autoFit !== false) {
      /* 先缩：内容放不下时等比缩小 */
      for (let i = 0; i < 14 && P.total > PH - 6 * P.S; i++) {
        const r = Math.max(0.55, (PH - 6 * P.S) / P.total);
        if (r > 0.999) break;
        k = Math.max(0.55, k * r);
        P = plan(k);
      }
      /* 再涨：内容不多时和装备卡一样放大到 112% 填满 */
      for (let i = 0; i < 8 && k < 1.12; i++) {
        const k2 = Math.min(1.12, Math.max(k, k * ((PH - 6 * P.S) / P.total)));
        if (k2 <= k + 0.004) break;
        const P2 = plan(k2);
        if (P2.total > PH - 6 * P2.S) break;
        k = k2;
        P = P2;
      }
    }
    const S = P.S;
    const overflow = P.total > PH - 6 * S;

    /* ---- 页眉 ---- */
    drawHeaderBand(od, theme, P.HEADER_H);

    /* ---- 图标 ---- */
    const ICON = 74 * S;
    const iconImg = st.iconSrc ? (IMAGES[st.iconSrc] || ensureIconImg(st.iconSrc)) : null;
    const icoX = 25 * S;
    const icoY = (P.HEADER_H - ICON) / 2;
    if (iconImg) {
      od.save();
      od.beginPath();
      roundRect(od, icoX, icoY, ICON, ICON, 3 * S);
      od.clip();
      od.drawImage(iconImg, icoX, icoY, ICON, ICON);
      od.restore();
    }
    const titleX = iconImg ? icoX + ICON + 22 * S : P.PADX;
    const titleMaxW = PW - titleX - 34 * S;

    /* ---- 名称 ---- */
    let fsT = 23 * S;
    let fTitle = font(fsT, 600);
    let tLines = wrap(st.title || '', fTitle, fTitle, titleMaxW);
    for (let i = 0; i < 12 && tLines.length > 2; i++) {
      fsT *= 0.9;
      fTitle = font(fsT, 600);
      tLines = wrap(st.title || '', fTitle, fTitle, titleMaxW);
    }
    const nameLH = fsT * 1.16;
    const fsEn = fsT;
    const enLH = fsEn * 1.16;
    const enH = enName ? 8 * S + enLH : 0;
    const groupH = tLines.length * nameLH + enH;
    const gy = iconImg
      ? Math.max(12 * S, icoY + (ICON - groupH) / 2)
      : Math.max(16 * S, (P.HEADER_H - groupH) / 2);

    const mtT = metrics(fTitle);
    let ty = gy;
    for (let i = 0; i < tLines.length; i++) {
      const ln = tLines[i];
      const base = ty + (nameLH - (mtT.asc + mtT.desc)) / 2 + mtT.asc;
      od.save();
      od.font = fTitle;
      od.fillStyle = C.offWhite;
      od.shadowColor = 'rgba(0,0,0,0.42)';
      od.shadowOffsetX = 2 * S;
      od.shadowOffsetY = 2 * S;
      od.shadowBlur = 4 * S;
      od.textAlign = 'left';
      const txtCn = ln.toks.map(function (t) { return t.t; }).join('');
      od.fillText(txtCn, titleX + inkLeft(fTitle, txtCn), base);
      od.restore();
      ty += nameLH;
    }
    ty += 8 * S;

    /* ---- 英文名（自动取图标英文名） ---- */
    if (enName) {
      let s3 = 1;
      let fEn = font(fsEn, 600);
      const txtEn = enName.toUpperCase();
      for (let i = 0; i < 14 && tw(fEn, txtEn) > titleMaxW && s3 > 0.45; i++) {
        s3 -= 0.06;
        fEn = font(fsEn * s3, 600);
      }
      const mtE = metrics(fEn);
      const bE = ty + (enLH - (mtE.asc + mtE.desc)) / 2 + mtE.asc;
      od.save();
      od.font = fEn;
      od.fillStyle = C.offWhite;
      od.textAlign = 'left';
      od.shadowColor = 'rgba(0,0,0,0.42)';
      od.shadowOffsetX = 2 * S;
      od.shadowOffsetY = 2 * S;
      od.shadowBlur = 4 * S;
      od.fillText(txtEn, titleX + inkLeft(fEn, txtEn), bE);
      od.restore();
    }

    /* ---- 页脚位置 ---- */
    const footY = PH - 30 * S - P.codeH;

    /* ---- 位阶 / 标签：两个方框 ---- */
    let y = P.HEADER_H + 22 * S;
    od.save();
    od.beginPath();
    od.rect(0, P.HEADER_H, PW, Math.max(1, footY - P.noteH - 10 * S - P.HEADER_H));
    od.clip();

    const fChip = font(13.5 * S, 600);
    const mtC = metrics(fChip);
    const chipPad = 17 * S;
    let cx = P.PADX;

    /* 位阶框 */
    const tierTxt = tier === 5 ? 'LEGENDARY' : tierLabel(tier);
    const wTier = tw(fChip, tierTxt) + chipPad * 2;
    od.fillStyle = 'rgba(10,12,9,0.34)';
    od.beginPath();
    roundRect(od, cx, y, wTier, P.chipH, 3 * S);
    od.fill();
    od.font = fChip;
    od.fillStyle = tColor;
    od.textAlign = 'left';
    const tierY = y + (P.chipH - (mtC.asc + mtC.desc)) / 2 + mtC.asc;
    if (tier === 5) {
      od.save();
      od.strokeStyle = '#0d0c09';
      od.lineWidth = 3 * S;
      od.lineJoin = 'round';
      od.strokeText(tierTxt, cx + chipPad, tierY);
      od.restore();
    }
    od.fillText(tierTxt, cx + chipPad, tierY);
    cx += wTier + 9 * S;

    /* 标签框 */
    if (tags.length) {
      const tagTxt = '｜' + tags.join('｜') + '｜';
      let s4 = 1;
      let fTag = font(13.5 * S, 500);
      const maxTagW = P.PADX + P.cw - cx - chipPad * 2;
      for (let i = 0; i < 12 && tw(fTag, tagTxt) > maxTagW && s4 > 0.5; i++) {
        s4 -= 0.07;
        fTag = font(13.5 * S * s4, 500);
      }
      const wTag = tw(fTag, tagTxt) + chipPad * 2;
      od.fillStyle = 'rgba(10,12,9,0.34)';
      od.beginPath();
      roundRect(od, cx, y, wTag, P.chipH, 3 * S);
      od.fill();
      const mtTg = metrics(fTag);
      od.font = fTag;
      od.fillStyle = '#CDCDCD';
      od.textAlign = 'left';
      od.fillText(tagTxt, cx + chipPad, y + (P.chipH - (mtTg.asc + mtTg.desc)) / 2 + mtTg.asc);
    }
    y += P.metaRow;

    /* ---- 正文 ---- */
    for (let i = 0; i < P.paras.length; i++) {
      const p = P.paras[i];
      if (i) y += 13 * P.Sb;
      if (p.bullet) {
        const d = 5 * S;
        const cy2 = y + P.lhBody * 0.46;
        od.fillStyle = 'rgba(255,239,215,0.55)';
        od.beginPath();
        od.moveTo(P.PADX + d, cy2 - d * 0.72);
        od.lineTo(P.PADX + d * 1.9, cy2);
        od.lineTo(P.PADX + d, cy2 + d * 0.72);
        od.lineTo(P.PADX, cy2);
        od.closePath();
        od.fill();
      }
      drawLines(od, p.lines, P.PADX + (p.bullet ? 26 * P.Sb : 0), y, P.lhBody,
        '#E9E2D2', C.descHigh, { font: P.fB, boldFont: P.fBB });
      y += p.lines.length * P.lhBody;
    }
    od.restore();

    if (P.notes.length) {
      od.save();
      od.shadowColor = 'rgba(0,0,0,.65)';
      od.shadowBlur = P.Sb * 1.2;
      od.shadowOffsetY = P.Sb * .55;
      y = footY - P.noteH + 30 * P.Sb;
      P.notes.forEach((lines, i) => {
        if (i) y += 9 * P.Sb;
        drawLines(od, lines, P.PADX, y, P.noteLH, '#C6C6C6', '#C6C6C6',
          { font: P.noteFont, boldFont: P.noteBold });
        y += lines.length * P.noteLH;
      });
      od.restore();
    } else if (st.codename) {
      const fC = font(14 * S, 500);
      const lines = wrap(st.codename, fC, fC, P.cw);
      drawLines(od, lines, P.PADX, footY, 14 * S * 1.32, 'rgba(198,198,198,0.92)', C.descHigh, { font: fC });
    }

    endPaper(ctx, od, st, backer);
    return { overflow: overflow, k: k };
  }

  /* FIREARMS */

  function cardSize(card) {
    return card.mode === 'gun' ? [CARD_H,CARD_W] : [CARD_W,CARD_H];
  }

  function paintCard(ctx, st) {
    const [w,h] = cardSize(st);
    for (const surface of [ctx.canvas,off]) {
      if (surface.width !== w) surface.width = w;
      if (surface.height !== h) surface.height = h;
    }
    if (ctx.canvas === canvas && preview3D) preview3D.sync(st);
    if (ctx.canvas === canvas && $('.canvas-wrap')?.classList.contains('magnified')) {
      canvas.style.width = w * Number($('.zoom .on').dataset.zoom) / 100 + 'px';
    }
    if (st?.mode === 'gun') return paintGun(ctx, st);
    if (st && st.mode === 'dlh') return paintDLH(ctx, st);
    return paintWiki(ctx, st);
  }

  function roundRect(c, x, y, w, h, r) {
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* 喷绘素材有的四周带透明边（活力那张右侧空了三分之一），
     先量出真正有像素的范围，只把这部分铺满页眉，避免横幅「短一截」 */
  const _bboxCache = new WeakMap();
  function alphaBBox(img) {
    if (_bboxCache.has(img)) return _bboxCache.get(img);
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const sw = 160, sh = Math.max(16, Math.round(160 * ih / Math.max(1, iw)));
    const cv = document.createElement('canvas');
    cv.width = sw; cv.height = sh;
    const cx = cv.getContext('2d');
    cx.drawImage(img, 0, 0, sw, sh);
    let d;
    try { d = cx.getImageData(0, 0, sw, sh).data; } catch (e) { d = null; }
    let x0 = sw, y0 = sh, x1 = -1, y1 = -1;
    if (d) {
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          if (d[(y * sw + x) * 4 + 3] > 10) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
    }
    const box = (x1 < 0)
      ? { x: 0, y: 0, w: iw, h: ih }
      : { x: x0 / sw * iw, y: y0 / sh * ih, w: (x1 - x0 + 1) / sw * iw, h: (y1 - y0 + 1) / sh * ih };
    _bboxCache.set(img, box);
    return box;
  }

  /* 页眉喷绘：底部做柔和淡出，避免在更高的卡面上出现生硬横切边 */
  const _hc = document.createElement('canvas');
  let headerImage;
  function drawHeaderArt(dst, img, w, h) {
    const W2 = Math.ceil(w), H2 = Math.ceil(h);
    if (headerImage === img && _hc.width === W2 && _hc.height === H2) {
      dst.drawImage(_hc, 0, 0);
      return;
    }
    if (_hc.width !== W2 || _hc.height !== H2) { _hc.width = W2; _hc.height = H2; }
    const c = _hc.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W2, H2);
    c.globalAlpha = 1;
    const bb = alphaBBox(img);
    c.drawImage(img, bb.x, bb.y, bb.w, bb.h, 0, 0, W2, H2);
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, H2 * 0.66, 0, H2);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.82)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W2, H2);
    c.globalCompositeOperation = 'source-over';
    headerImage = img;
    dst.drawImage(_hc, 0, 0);
  }

  /* =========================================================
     DOM
     ========================================================= */
  const $ = s => document.querySelector(s);
  const canvas = document.getElementById('card');
  const ctx = canvas.getContext('2d');
  let preview3D;
  let lastInfo = { overflow: false, k: 1 };

  let rafPending = false;
  function scheduleRender() {
    if (!$('#app').hidden) saveLocal();
    requestPreview();
  }

  function requestPreview() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      if (store.active < 0 || $('#app').hidden) return;
      try {
        lastInfo = paintCard(ctx, state);
        updateStatus();
      } catch (e) {
        console.error(e);
      }
    });
  }

  function updateStatus() {
    const el = $('#status');
    if (!el) return;
    const theme = THEMES[state.mode === 'gun' ? 'weapon' : state.theme];
    $('#stage').style.setProperty('--card-light',theme.accent);
    el.title = state.mode === 'dlh' ? '异锁领域卡' : state.mode === 'gun' ? '枪械卡' : theme.cn;
    el.classList.toggle('warn',lastInfo.overflow);
    el.textContent = lastInfo.overflow
      ? (state.mode === 'gun' ? '内容超出 · 请精简标签或效果' : '内容超出 · 已缩放至 ' + Math.round(lastInfo.k * 100) + '%')
      : cardSize(state).join(' × ');
  }

  function toast(msg, undo, roll) {
    const t = $('#toast');
    const text=document.createElement('span');
    t.replaceChildren(text);
    if (roll && Number.isInteger(roll.total)) {
      text.className='toast-roll';
      text.dataset.kind=roll.kind;
      const points=document.createElement('strong'), title=document.createElement('b'), formula=document.createElement('small');
      points.textContent=roll.total;
      title.textContent=roll.title;
      formula.textContent=roll.formula;
      text.append(roll.name+' · ',points,title,formula);
    } else text.textContent=msg;
    if (undo) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '撤销';
      button.onclick = undo;
      t.append(button);
    }
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      t.classList.remove('show');
      t.querySelector('button')?.remove();
    }, undo ? 9000 : 2200);
  }

  /* =========================================================
     面板
     ========================================================= */
  /* 图标库的筛选状态（不进 state，避免污染工程文件） */
  let pickerTab = '';
  let pickerQuery = '';

  /* 切模板：换配色，并按记录自动切换到该类型的图标（自定义上传的图不动） */
  function setTheme(nt) {
    if (!THEMES[nt]) return;
    const prev = state.theme;
    state.theme = nt;
    if (!state.iconByTheme) state.iconByTheme = {};
    /* 记住旧主题当前用的预设图标 */
    if (isPreset(state.iconSrc)) state.iconByTheme[prev] = state.iconSrc;
    /* 跟随主题：换成新类型记住的那件 */
    if (state.iconFollow !== false && !state.iconLocked) {
      const prevIcon = state.iconSrc;
      state.iconSrc = state.iconByTheme[nt] || defaultIconFor(nt);
      state.iconByTheme[nt] = state.iconSrc;
      if (state.iconSrc !== prevIcon) state.dlhEn = '';   /* 图标变了，英文名回到自动 */
    }
    pickerTab = nt;
  }

  /* 只重绘图标格子，保持搜索框焦点 */
  function renderPickerGrid() {
    const box = document.getElementById('pkGrid');
    if (!box) return;
    const q = pickerQuery.trim().toLowerCase();
    const tab = pickerTab || state.theme;
    let pool = presetsOf(tab);
    if (q) pool = PRESETS.filter(x => x.n.toLowerCase().indexOf(q) >= 0);
    let html = '';
    for (const it of pool) {
      html += '<button class="pk' + (state.iconSrc === it.k ? ' on' : '') + '" data-act="icon" data-src="' + it.k + '" title="' + esc(it.n) + '">' +
        '<img src="' + (IMG[it.k] || '') + '" alt="" loading="lazy"><span>' + esc(it.n) + '</span></button>';
    }
    box.innerHTML = html || '<div class="pk-empty">没有匹配的图标</div>';
  }

  /* ---------- 图标选择块（两种模式共用） ---------- */
  function iconBlockHTML(st) {
    let html = '';
    html += '<div class="field"><div class="icon-row" id="iconRow">';
    if (st.iconSrc) {
      const nm = isPreset(st.iconSrc) ? PRESET_BY_KEY[st.iconSrc].n : '自定义图标';
      html += `<button class="icon-slot" data-act="icon" data-src="${esc(st.iconSrc)}" title="重新应用图标英文名"><img src="${esc(IMG[st.iconSrc] || '')}" alt="${esc(nm)}"></button>`;
    }
    html += '<div class="icon-cur" id="iconCur">' + (st.iconSrc ? esc(isPreset(st.iconSrc) ? PRESET_BY_KEY[st.iconSrc].n : '自定义图片') : '无') + '</div>';
    html += '<button class="btn" data-act="upload">上传图标</button><button class="btn ghost" data-act="icon-clear" title="移除图标" aria-label="移除图标"' + (st.iconSrc ? '' : ' disabled') + '><i class="stamp trash"></i></button>';
    html += '</div></div>';

    const tab = pickerTab || st.theme;
    html += '<div class="field"><label>预设图标 <span class="sub">' + PRESETS.length + ' 件</span></label>';
    html += '<div class="pk-tabs">';
    for (const k in THEMES) {
      const list = presetsOf(k);
      html += '<button class="pk-tab' + (tab === k ? ' on' : '') + '" data-act="pick-tab" data-tab="' + k + '">' +
        themeIcon(k) + THEMES[k].cn + '<i>' + list.length + '</i></button>';
    }
    html += '</div>';
    html += '<input type="search" class="pk-search" id="pkSearch" data-picker="q" value="' + esc(pickerQuery) + '" placeholder="搜索全部图标，如 Gauntlet" aria-label="搜索预设图标">';
    html += '<div class="pk-grid" id="pkGrid"></div></div>';
    html += '<label class="switch" style="margin:10px 0 2px"><input type="checkbox" data-bind="iconFollow"' + (st.iconFollow !== false ? ' checked' : '') + '><span class="track"></span><span class="lbl">切模板时改用该类型的图标</span></label>';
    return html;
  }

  /* ---------- Deadlock Heart 面板 ---------- */
  function dlhPanelHTML(st) {
    const autoEn = isPreset(st.iconSrc) ? PRESET_BY_KEY[st.iconSrc].n : '';
    const selected = dlhEffects(st);
    return `<section class="sec domain-face">
      <div class="card-identity">
        <div class="field"><label>卡名</label><input type="text" data-bind="title" value="${esc(st.title)}" placeholder="未命名"></div>
        <div class="field"><label>类型</label>
          <select data-bind="dlhKind">${DLH_KINDS.map(k => `<option${k === st.dlhKind ? ' selected' : ''}>${k}</option>`).join('')}</select>
        </div>
      </div>
      <div class="field"><label>英文名 <span class="sub">留空时跟随图标</span></label>
        <input type="text" data-bind="dlhEn" value="${esc(st.dlhEn)}" placeholder="${esc(autoEn || 'English Name')}">
      </div>
      <div class="field"><label>位阶</label><div class="tier-row" role="group" aria-label="位阶">
        ${TIERS.map(t => `<button class="tier-btn${Number(st.dlhTier)===t.n?' on':''}" data-act="tier" data-n="${t.n}" aria-pressed="${Number(st.dlhTier)===t.n}" style="--tc:${t.color}">${tierLabel(t.n)}</button>`).join('')}
      </div></div>
      <div class="field"><label>页脚效应</label><div class="effect-tags" role="group" aria-label="效应标签">
        ${Object.entries(DLH_EFFECTS).map(([name, rule]) =>
          `<button type="button" class="mode-btn" data-act="dlh-effect" data-tag="${name}" title="${esc(rule)}" aria-pressed="${selected.includes(name)}"><i class="stamp ${effectIcons[name]}"></i>${name}</button>`
        ).join('')}
      </div></div>
      <div class="field manuscript"><label>正文 <span class="sub">空行分段，**加粗**</span></label>
        <textarea data-bind="dlhBody" rows="8" placeholder="输入卡牌正文">${esc(st.dlhBody)}</textarea>
      </div>
    </section>`;
  }

  /* 卡片库顺序：装备卡按手动顺序在前，异锁领域卡跟在后面并按 Tier 1→4、Legendary 自动排序 */
  function orderedCards() {
    return store.cards
      .map((c, i) => ({ c: c, i: i }))
      .filter(({c}) => visibleCard(c))
      .sort((a, b) => {
        const da = a.c.mode === 'dlh' ? 1 : 0;
        const db = b.c.mode === 'dlh' ? 1 : 0;
        if (da !== db) return da - db;
        if (da === 1) {
          const ta = Math.max(1, Math.min(5, parseInt(a.c.dlhTier, 10) || 1));
          const tb = Math.max(1, Math.min(5, parseInt(b.c.dlhTier, 10) || 1));
          if (ta !== tb) return ta - tb;
        }
        return a.i - b.i;
      });
  }

  /* 卡片库 / 拼盘列表里的小徽章：类别用类别色，位阶用档位色单独一个框 */
  function cardBadges(c) {
    if (c.mode === 'gun') return '<span class="lib-tag th-weapon">枪械</span>';
    const th = THEMES[c.theme] || THEMES.weapon;
    const isDlh = c.mode === 'dlh';
    const t = Math.max(1, Math.min(5, parseInt(c.dlhTier, 10) || 1));
    let h = '<span class="lib-tag th-' + (THEMES[c.theme] ? c.theme : 'weapon') + '">' + (th.tag || th.cn) + '</span>';
    if (isDlh) h += '<span class="lib-tier' + (t === 5 ? ' legendary' : '') + '" style="--tc:' + tierColor(t) + '">' + tierLabel(t, true) + '</span>';
    return h;
  }

  let editing = 'face', libFilter = 'all';
  let libraryRows = [], picked = null, pickAnchor = null;
  function editorView(view) {
    if (picked && view !== 'library') setPicking(false);
    $('#app').dataset.view = view;
    document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed',b.dataset.view === view));
  }
  function editorPart(part, reset = true) {
    const effects = state.mode !== 'dlh';
    $('#editTabs [data-part="effects"]').textContent = state.mode === 'gun' ? '标签' : '能力';
    $('#editTabs [data-part="icon"]').textContent = state.mode === 'gun' ? '插画' : '图标';
    $('#editTabs [data-part="effects"]').hidden = !effects;
    editing = !effects && part === 'effects' ? 'face' : part;
    document.querySelectorAll('#editTabs button').forEach(b => b.setAttribute('aria-pressed',b.dataset.part === editing));
    for (const section of $('#panel').children) {
      section.hidden = (section.dataset.part || 'face') !== editing ||
        (section.id === 'codeFooter' && state.mode === 'dlh' && dlhEffects(state).length > 0);
    }
    if (editing === 'icon') {
      if (state.mode === 'gun') renderGunGallery(state);
      else if (!$('#pkGrid').hasChildNodes()) renderPickerGrid();
    }
    if (editing === 'sheet') renderSheetOptions();
    if (reset) {
      const panel = $('#panel');
      panel.scrollTop = 0;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        panel.animate([{opacity:.65,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
      }
    }
  }
  function selectLibraryRow(button) {
    const previous = $('#libraryList .on');
    if (previous === button) return;
    previous?.classList.remove('on');
    previous?.setAttribute('aria-pressed','false');
    button.classList.add('on');
    button.setAttribute('aria-pressed','true');
  }

  function setPicking(on) {
    if (on) editorView('library');
    picked = on ? new Set() : null;
    pickAnchor = null;
    $('#library').classList.toggle('picking', on);
    $('#libMulti').setAttribute('aria-pressed', on);
    syncPicks();
  }

  function syncPicks() {
    let shown = 0;
    const list = $('#libraryList');
    libraryRows.forEach(({c,i}, index) => {
      const pressed = picked ? picked.has(c) : i === store.active;
      if (pressed) shown++;
      const button = list.children[index].firstElementChild;
      if (button.getAttribute('aria-pressed') !== String(pressed)) button.setAttribute('aria-pressed', pressed);
    });
    if (!picked) return;
    const hidden = picked.size - shown;
    $('#batchCount').textContent = '已选 ' + picked.size + ' 张';
    $('#batchHidden').textContent = hidden ? '其中 ' + hidden + ' 张已隐藏' : '';
    const all = $('[data-act=lib-all]');
    all.textContent = libFilter === 'all' && !$('#libSearch').value.trim() ? '全选' : '全选结果';
    all.disabled = shown === libraryRows.length;
    $('[data-act=lib-invert]').disabled = !libraryRows.length;
    $('[data-act=lib-clear]').disabled = !picked.size;
    for (const button of document.querySelectorAll('.batch-tools button')) button.disabled = !picked.size;
  }

  function pickCard(card, range) {
    if (!picked) {
      setPicking(true);
      if (range) pickAnchor = state;
    }
    const from = range && pickAnchor ? libraryRows.findIndex(({c}) => c === pickAnchor) : -1;
    if (from >= 0) {
      const to = libraryRows.findIndex(({c}) => c === card);
      for (let j = Math.min(from,to); j <= Math.max(from,to); j++) picked.add(libraryRows[j].c);
    } else {
      if (!picked.delete(card)) picked.add(card);
      pickAnchor = card;
    }
    syncPicks();
  }

  function pickList(action) {
    if (!picked) setPicking(true);
    pickAnchor = null;
    if (action === 'lib-clear') picked.clear();
    else for (const {c} of libraryRows) {
      if (action === 'lib-invert' && picked.has(c)) picked.delete(c);
      else picked.add(c);
    }
    syncPicks();
  }

  function pickedCards() {
    return orderedCards().map(({c}) => c).filter(c => picked.has(c));
  }

  function updateLibraryField(key) {
    if ($('#libSearch').value.trim()) return renderLibrary();
    const row = $('#libraryList .lib-item.on');
    if (!row) return;
    if (key === 'title') row.querySelector('.lib-name').textContent = row.title = state.title || '未命名';
    if (key === 'gunGroup') row.querySelector('.lib-meta').innerHTML = cardBadges(state) + ' ' + esc(state.gunGroup);
  }
  function renderLibrary(reveal = false) {
    const list = $('#libraryList'), oldScroll = list.scrollTop;
    const q = $('#libSearch').value.trim().toLowerCase();
    const available = orderedCards();
    libraryRows = available.filter(({c}) =>
      (libFilter === 'all' || libFilter === c.mode) &&
      (!q || (c.mode === 'gun' ? [c.title,c.gunModel,c.gunGroup,c.gunTags] : [c.title,c.dlhEn,isPreset(c.iconSrc) && PRESET_BY_KEY[c.iconSrc].n,c.codename,c.mode === 'dlh' && c.dlhEffects]).some(x => x && String(x).toLowerCase().includes(q))));
    $('#libCount').textContent = (libraryRows.length === available.length ? '' : libraryRows.length + ' / ') + available.length + ' 张';
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed',b.dataset.filter === libFilter));
    $('#library [data-act=lib-del]').disabled = !available.length;
    list.innerHTML = libraryRows.map(({c,i}) => {
      const th = c.mode === 'gun' ? THEMES.weapon : THEMES[c.theme] || THEMES.weapon;
      const src = cardImageData(c) && /^custom:/.test(cardImage(c)) ? cardImageData(c) : IMG[cardImage(c)];
      const icon = src ? `<img loading="lazy" class="${gunPhotos[cardImage(c)]?.flip?'facing-left':''}" src="${esc(src)}" alt="">` : glyph('cards');
      const move = c.mode === 'dlh' ? '' : `<div class="lib-move">
        <button data-act="lib-up" data-i="${i}" title="上移">↑</button>
        <button data-act="lib-down" data-i="${i}" title="下移">↓</button></div>`;
      return `<div class="entry">
        <button class="lib-item${i===store.active?' on':''}" aria-pressed="${i===store.active}" data-act="lib-open" data-i="${i}" title="${esc(c.title || '未命名')}">
          <span class="thumb${c.mode==='gun'?' gun-thumb':''}" style="background:${th.bg};color:${th.accent}">${icon}</span>
          <span class="lib-detail"><span class="lib-name">${esc(c.title || '未命名')}</span>
          <span class="lib-meta">${cardBadges(c)} ${c.mode === 'dlh' ? esc(c.dlhKind) : c.mode === 'gun' ? esc(c.gunGroup) : '装备卡'}</span></span>
        </button>${move}</div>`;
    }).join('') || '<p class="no-card">没有匹配的卡片</p>';
    if (picked) syncPicks();
    list.scrollTop = oldScroll;
    if (reveal) list.querySelector('.on')?.scrollIntoView({block:'nearest'});
  }
  function confirmEdit(title, action, cards) {
    const dialog = $('#confirmCard'), original = state, previous = store;
    const list = $('#deleteList'), message = dialog.querySelector('p');
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('[value=ok]').textContent = cards ? '删除' : '确定';
    list.hidden = !cards;
    if (cards) {
      const shown = new Set(libraryRows.map(({c}) => c));
      const hidden = cards.filter(c => !shown.has(c)).length;
      message.textContent = hidden ? '其中 ' + hidden + ' 张不在当前筛选结果中。' : '只从个人卡片库移除，已发放的手牌会保留。';
      list.innerHTML = cards.map(c => `<li>${cardBadges(c)}<span class="delete-name">${esc(c.title || '未命名')}</span>${shown.has(c) ? '' : '<small>筛选外</small>'}</li>`).join('');
    } else {
      message.textContent = '当前卡片「' + (state.title || '未命名') + '」';
    }
    dialog.returnValue = '';
    dialog.addEventListener('close', () => {
      list.replaceChildren();
      if (dialog.returnValue !== 'ok') return;
      if (state !== original || store !== previous) return toast('卡库已更改，请重新操作');
      action();
    }, {once:true});
    dialog.showModal();
    list.scrollTop = 0;
  }
  function standardPanel(st) {
    const theme = THEMES[st.theme];
    let html = '';
    /* 模板 */
    html += '<section class="sec palette"><div class="themes" role="group" aria-label="卡片主题">';
    for (const k in THEMES) {
      const t = THEMES[k];
      html += `<button class="theme-btn${st.theme===k?' on':''}" style="--tone:${t.accent};--base:${t.bg}" data-act="theme" data-theme="${k}" aria-pressed="${st.theme===k}">
        ${themeIcon(k)}${t.cn}</button>`;
    }
    html += '</div></section>';

    if (st.mode === 'dlh') {
      html += dlhPanelHTML(st);
    } else {

    /* 基本信息 */
    html += '<section class="sec"><h2>基本信息 <span class="cn">Header</span></h2>';
    html += '<div class="field"><label>名称</label><input type="text" data-bind="title" value="' + esc(st.title) + '" placeholder="卡牌名称"></div>';
    html += '<div class="row">';
    html += '<div class="field" style="flex:1 1 auto"><label>品质</label><input type="text" data-bind="rarityText" value="' + esc(st.rarityText) + '" placeholder="Legendary"></div>';
    html += '<div class="field" style="flex:0 0 auto"><label>颜色</label><input type="color" data-bind="rarityColor" value="' + st.rarityColor + '"></div>';
    html += '</div>';
    html += '<div class="row">';
    html += '<div class="field" style="flex:1 1 auto"><label>角标（可选）</label><input type="text" data-bind="badgeText" value="' + esc(st.badgeText) + '" placeholder="ENHANCED"></div>';
    html += '<div class="field" style="flex:0 0 auto"><label>颜色</label><input type="color" data-bind="badgeColor" value="' + st.badgeColor + '"></div>';
    html += '</div>';
    html += '<div class="field"><label>右上角类型标签</label><div class="row">';
    html += '<input type="text" data-bind="typeText" value="' + esc(st.typeText) + '" placeholder="留空则自动：' + theme.en + ' Item">';
    html += '<label class="switch" style="flex:0 0 auto" title="显示 / 隐藏"><input type="checkbox" data-bind="showType"' + (st.showType !== false ? ' checked' : '') + '><span class="track"></span></label>';
    html += '</div></div>';
    html += '</section>';

    /* 属性行 */
    html += '<section class="sec" data-part="effects"><h2>属性行 <span class="cn">Base stats</span></h2><div class="slist" id="statList">';
    st.stats.forEach((s, i) => {
      html += '<div class="srow"><span class="num">' + (i + 1) + '</span>' +
        '<input type="text" data-stat="' + i + '" value="' + esc(s) + '" placeholder="+30% Melee Damage">' +
        '<span class="rowbtns">' +
        '<button class="btn icon sm ghost" data-act="stat-up" data-i="' + i + '" title="上移">↑</button>' +
        '<button class="btn icon sm ghost" data-act="stat-down" data-i="' + i + '" title="下移">↓</button>' +
        '<button class="btn icon sm ghost" data-act="stat-del" data-i="' + i + '" title="删除">✕</button>' +
        '</span></div>';
    });
    html += '</div><button class="add-line" data-act="stat-add">＋ 添加属性行</button>';
    html += '<div class="hint">用 <code>**文字**</code> 包住的部分会以高亮色显示。</div></section>';

    /* 能力块 */
    html += '<section class="sec" data-part="effects"><h2>被动 / 主动 <span class="cn">' + st.blocks.length + ' 组</span></h2><div class="blocks">';
    st.blocks.forEach((b, bi) => {
      html += '<div class="block">';
      html += '<div class="block-head">';
      html += '<span class="tag ' + b.kind + '">' + (b.kind === 'active' ? 'Active' : 'Passive') + '</span>';
      html += '<select data-block="' + bi + '" data-f="kind" style="width:88px">' +
        '<option value="passive"' + (b.kind === 'passive' ? ' selected' : '') + '>被动</option>' +
        '<option value="active"' + (b.kind === 'active' ? ' selected' : '') + '>主动</option></select>';
      html += '<span class="grow"></span>';
      html += '<button class="btn icon sm ghost" data-act="block-up" data-i="' + bi + '" title="上移">↑</button>';
      html += '<button class="btn icon sm ghost" data-act="block-down" data-i="' + bi + '" title="下移">↓</button>';
      html += '<button class="btn icon sm ghost" data-act="block-del" data-i="' + bi + '" title="删除">✕</button>';
      html += '</div>';

      html += '<div class="block-body">';
      html += '<div><div class="mini-label">冷却 / 充能（可留空）</div><div class="cdrow">' +
        iconSelectHTML(b.cdIcon, 'data-block="' + bi + '" data-f="cdIcon"') +
        '<input type="text" data-block="' + bi + '" data-f="cooldown" value="' + esc(b.cooldown) + '" placeholder="10s"></div></div>';
      html += '<div><div class="mini-label">描述</div><textarea data-block="' + bi + '" data-f="desc" rows="3" placeholder="Pierces through parry.">' + esc(b.desc) + '</textarea></div>';
      html += '<div><div class="mini-label">数值盒</div><div class="boxes">';
      b.boxes.forEach((bx, xi) => {
        html += '<div class="boxrow">' +
          iconSelectHTML(bx.icon, 'data-block="' + bi + '" data-box="' + xi + '" data-f="icon"') +
          '<input type="text" data-block="' + bi + '" data-box="' + xi + '" data-f="value" value="' + esc(bx.value) + '" placeholder="16%">' +
          '<input type="text" data-block="' + bi + '" data-box="' + xi + '" data-f="label" value="' + esc(bx.label) + '" placeholder="Cooldown Reduction">' +
          '<button class="del" data-act="box-del" data-i="' + bi + '" data-x="' + xi + '" title="删除">✕</button>' +
          '</div>';
      });
      html += '</div><button class="add-line" style="margin-top:6px" data-act="box-add" data-i="' + bi + '">＋ 添加数值盒</button></div>';
      html += '</div></div>';
    });
    html += '</div>';
    html += '<div class="tools-inline" style="margin-top:10px">' +
      '<button class="btn sm" data-act="block-add" data-kind="passive">＋ 被动</button>' +
      '<button class="btn sm" data-act="block-add" data-kind="active">＋ 主动</button></div>';
    html += '</section>';

    }

    html += '<section class="sec" data-part="icon"><h2>图标</h2>' + iconBlockHTML(st) + '</section>';
    /* 页脚 */
    html += '<section id="codeFooter" class="sec" data-part="type"><h2>页脚 <span class="cn">Footer</span></h2>';
    html += '<div class="field"><label>开发代号 / 备注行</label><input type="text" data-bind="codename" value="' + esc(st.codename) + '" placeholder="Development name: upgrade_xxx"></div></section>';

    return html;
  }

  function renderPanel({ refreshLibrary = true } = {}) {
    const st = state;
    const app = $('#app');
    if (store.active >= 0 && app.classList.contains('empty-library')) $('.legend-fan').replaceChildren();
    app.classList.toggle('empty-library', store.active < 0);
    $('[data-top="grant"]').hidden = st.mode === 'gun' || store.active < 0;
    const p = $('#panel');
    if (store.active < 0) {
      p.replaceChildren();
      renderLibrary();
      showLegends();
      return;
    }
    const changed = p.dataset.card !== st.id;
    const iconScroll = $('#pkGrid')?.scrollTop || 0;
    if (changed) {
      p.dataset.card = st.id;
      p.scrollTop = 0;
      pickerTab = st.theme;
      pickerQuery = '';
    }
    if (refreshLibrary) renderLibrary(changed);
    let html = '';

    /* 模式 */
    html += '<section class="sec templates"><div class="modes" role="group" aria-label="卡片模式">';
    if (EQUIPMENT_ENABLED) html += '<button class="mode-btn' + (st.mode === 'wiki' ? ' on' : '') + '" data-act="mode" data-mode="wiki">装备卡</button>';
    html += '<button class="mode-btn' + (st.mode === 'dlh' ? ' on' : '') + '" aria-pressed="'+(st.mode==='dlh')+'" data-act="mode" data-mode="dlh"><i class="stamp magic"></i>异锁领域卡</button>';
    html += '<button class="mode-btn' + (st.mode === 'gun' ? ' on' : '') + '" aria-pressed="'+(st.mode==='gun')+'" data-act="mode" data-mode="gun"><i class="stamp gun"></i>枪械卡</button>';
    html += '</div></section>';

    html += st.mode === 'gun' ? gunPanel(st) : standardPanel(st);

    /* 排版 */
    html += '<section class="sec" data-part="type"><h2>排版 <span class="cn">Type</span></h2>';
    html += '<div class="row" style="margin-bottom:10px">';
    html += '<div class="field" style="flex:1 1 auto"><label>中文字体</label><select data-bind="cjkFont">';
    for (const k in FONT_SETS) html += '<option value="' + k + '"' + (st.cjkFont === k ? ' selected' : '') + '>' + FONT_SETS[k].cn + '（' + k + '）</option>';
    html += '</select></div></div>';
    html += '<label class="switch"><input type="checkbox" data-bind="autoFit"' + (st.autoFit ? ' checked' : '') + '><span class="track"></span><span class="lbl">内容自动适配卡片高度</span></label>';
    html += '<label class="switch" style="margin-top:10px"><input type="checkbox" data-bind="fullBleed"' + (st.fullBleed ? ' checked' : '') + '><span class="track"></span><span class="lbl">满版（不留边、无投影）</span></label>';
    html += '<div class="field" style="margin-top:12px"><label>内容大小 <b id="densVal" style="color:var(--gold)">' + Math.round((Number(st.density)||1)*100) + '%</b></label>' +
      '<input type="range" min="85" max="115" step="1" value="' + Math.round((Number(st.density)||1)*100) + '" data-range="density" style="width:100%"></div>';
    if (st.mode === 'wiki') {
      html += '<div class="hint">中文用 SGH，英文与符号用 Oracle（VALVE Oracle），与 wiki 保持同一套字形。</div>';
    }
    html += '</section>';

    /* 导出 */
    html += '<section class="sec" data-part="sheet"><h2>导出设置</h2>';
    html += '<label class="switch"><input type="checkbox" data-global="bgBlack"' + (BG_BLACK ? ' checked' : '') + '><span class="track"></span><span class="lbl">导出带黑底（单张与拼盘共用）</span></label>';
    html += `<div class="field sheet-options"><label>拼盘导出 <span class="sub">多张合成一张</span></label>
      <div class="sheet-head">
        <select aria-label="拼盘张数" id="sheetCount">${[4,6,8,9,12].map(n=>`<option value="${n}"${n === SHEET_COUNT?' selected':''}>${n} 张</option>`).join('')}</select>
        <select aria-label="拼盘行数" id="sheetRows"></select>
      </div>
      <div class="sheet-pick"></div>
      <div class="sheet-bar"><button class="btn sm ghost" data-act="sheet-all">全选</button>
        <button class="btn sm ghost" data-act="sheet-none">清空</button></div>
      <div class="sheet-list"></div>
      <button class="btn" data-act="sheet" style="width:100%;margin-top:8px">导出拼盘 PNG</button>
      <div class="hint" id="sheetInfo"></div></div></section>`;

    p.innerHTML = html;
    editorPart(editing,false);
    if (!changed && $('#pkGrid')) $('#pkGrid').scrollTop = iconScroll;
    for (const field of p.querySelectorAll('.field')) {
      const label = field.querySelector(':scope > label:not(.switch)');
      const input = field.querySelector('input[data-bind],textarea[data-bind],select[data-bind]');
      if (label && input) {
        input.id = 'edit-' + input.dataset.bind;
        label.htmlFor = input.id;
      }
    }
  }

  function renderSheetOptions() {
    $('.sheet-list').innerHTML = orderedCards().map(({c}) => {
      const on = sheetSel[c.id] !== false;
      return `<label class="sheet-item${on ? ' on' : ''}">
        <input type="checkbox" data-sheet="${esc(c.id)}"${on ? ' checked' : ''}>
        <span class="lib-name">${esc(c.title || '未命名')}</span>${cardBadges(c)}
      </label>`;
    }).join('');
    updateSheetInfo();
  }

  function updateSheetInfo() {
    const total = $('.sheet-list').childElementCount;
    const selected = document.querySelectorAll('.sheet-item.on').length;
    const cards = sheetCards();
    const choices = allowedRows(cards);
    const rows = pickRows(choices,SHEET_ROWS);
    $('#sheetRows').innerHTML = choices.map(n=>
      `<option value="${n}"${n === rows?' selected':''}>${n} 行</option>`).join('');
    $('.sheet-pick').innerHTML = `勾选 <b>${selected}</b> / ${total} 张，本次排 <b>${cards.length}</b> 张`;
    $('#sheetInfo').textContent = sheetInfo(cards,rows);
  }

  function iconSelectHTML(cur, attrs) {
    let h = '<select ' + attrs + '>';
    h += '<option value=""' + (!cur ? ' selected' : '') + '>无</option>';
    for (const d of ICON_DEFS) h += '<option value="' + d.k + '"' + (cur === d.k ? ' selected' : '') + '>' + d.n + '</option>';
    h += '</select>';
    return h;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- 交互 ---------- */
  function bindPanel() {
    const p = $('#workspace');
    function filterLibrary() {
      pickAnchor = null;
      $('#libraryList').scrollTop = 0;
      renderLibrary();
    }
    $('#libSearch').oninput = filterLibrary;
    document.addEventListener('keydown', e => {
      if ($('#app').hidden || e.isComposing || e.defaultPrevented || e.target.closest('dialog') || $('#app .project-menu[open]')) return;
      if (e.key === 'Escape' && picked && !(e.target.id === 'libSearch' && e.target.value)) {
        setPicking(false);
        $('#libMulti').focus();
        return;
      }
      if (e.target.closest('input,select,textarea,[contenteditable]') || (!picked && !e.target.closest('#library'))) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && store.active >= 0) {
        e.preventDefault();
        pickList('lib-all');
      } else if (e.key === 'Delete' && !e.repeat && picked?.size) {
        e.preventDefault();
        confirmDelete(pickedCards());
      }
    });
    editorView('edit');
    $('#views').onclick = e => {
      const button = e.target.closest('button[data-view]');
      if (button) editorView(button.dataset.view);
    };
    $('#editTabs').onclick = e => {
      if (e.target.dataset.part) editorPart(e.target.dataset.part);
    };
    $('.shelf-filter').onclick = e => {
      if (!e.target.dataset.filter) return;
      libFilter = e.target.dataset.filter;
      filterLibrary();
    };
    p.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.picker === 'q') {
        pickerQuery = t.value;
        renderPickerGrid();
        return;
      }
      if (t.dataset.bind) {
        const k = t.dataset.bind;
        state[k] = t.type === 'checkbox' ? t.checked : t.value;
        if (k === 'cjkFont') { _wc.clear(); _mtc.clear(); }
        if (k === 'gunTags') {
          const selected = gunTags(state);
          p.querySelectorAll('[data-tag]').forEach(b => b.setAttribute('aria-pressed',selected.includes(b.dataset.tag)));
        }
        if (['title','gunModel','gunGroup','gunTags','dlhEn','codename'].includes(k)) updateLibraryField(k);
        scheduleRender();
        return;
      }
      if (t.dataset.range === 'density') {
        state.density = Number(t.value) / 100;
        const el = document.getElementById('densVal');
        if (el) el.textContent = t.value + '%';
        scheduleRender(); return;
      }
      if (t.dataset.stat !== undefined && t.dataset.block === undefined) {
        state.stats[+t.dataset.stat] = t.value;
        scheduleRender(); return;
      }
      if (t.dataset.block !== undefined) {
        const bi = +t.dataset.block;
        const f = t.dataset.f;
        if (t.dataset.box !== undefined) {
          state.blocks[bi].boxes[+t.dataset.box][f] = t.value;
        } else {
          state.blocks[bi][f] = t.value;
        }
        scheduleRender(); return;
      }
    });

    p.addEventListener('change', e => {
      const t = e.target;
      if (t.tagName === 'SELECT' && t.dataset.bind) {
        state[t.dataset.bind] = t.value;
        if (t.dataset.bind === 'cjkFont') { _wc.clear(); _mtc.clear(); }
        if (t.dataset.bind === 'dlhKind') {
          state.dlhTags = '异锁｜' + t.value;
          renderPanel(); scheduleRender(); return;
        }
        scheduleRender(); return;
      }
      if (t.tagName === 'SELECT' && t.dataset.block !== undefined) {
        const bi = +t.dataset.block, f = t.dataset.f;
        if (t.dataset.box !== undefined) state.blocks[bi].boxes[+t.dataset.box][f] = t.value;
        else state.blocks[bi][f] = t.value;
        if (f === 'kind') renderPanel();
        scheduleRender(); return;
      }
      if (t.dataset.sheet) {
        sheetSel[t.dataset.sheet] = t.checked;
        t.closest('.sheet-item').classList.toggle('on',t.checked);
        updateSheetInfo();
        return;
      }
      if (t.id === 'sheetCount' || t.id === 'sheetRows') {
        if (t.id === 'sheetCount') SHEET_COUNT = parseInt(t.value, 10) || 8;
        else SHEET_ROWS = parseInt(t.value, 10) || 2;
        updateSheetInfo();
        return;
      }
      if (t.type === 'checkbox' && t.dataset.global === 'bgBlack') {
        BG_BLACK = t.checked;
        scheduleRender();
        return;
      }
      if (t.type === 'checkbox' && t.dataset.bind) {
        state[t.dataset.bind] = t.checked;
        scheduleRender();
      }
    });

    p.addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      const i = +btn.dataset.i;

      switch (act) {
        case 'theme': {
          setTheme(btn.dataset.theme);
          renderPanel(); scheduleRender(); break;
        }
        case 'dlh-effect': {
          const tag = btn.dataset.tag, selected = dlhEffects(state);
          const active = selected.includes(tag);
          state.dlhEffects = active ? selected.filter(name => name !== tag) : [...selected, tag];
          btn.setAttribute('aria-pressed', !active);
          updateLibraryField('dlhEffects'); scheduleRender(); break;
        }
        case 'gun-tag': {
          const tag = btn.dataset.tag, tags = gunTags(state);
          state.gunTags = (tags.includes(tag) ? tags.filter(x=>x!==tag) : [...tags,tag]).join(' ');
          btn.setAttribute('aria-pressed',!tags.includes(tag));
          $('[data-bind="gunTags"]').value = state.gunTags;
          updateLibraryField('gunTags'); scheduleRender(); break;
        }
        case 'gun-art':
          state.gunArt = btn.dataset.art;
          delete state.gunData;
          renderPanel(); scheduleRender(); break;
        case 'mode': {
          const m = btn.dataset.mode;
          if (m === state.mode || !visibleCard({mode:m})) break;
          if (m === 'gun' && state.gunArt == null) {
            Object.assign(state, blankGun(), {title:state.title,theme:state.theme});
          }
          state.mode = m;
          ensureIconData();
          renderPanel(); scheduleRender(); break;
        }
        case 'tier':
          state.dlhTier = parseInt(btn.dataset.n, 10) || 1;
          renderPanel(); scheduleRender(); break;
        case 'lib-open':
          if (picked || e.shiftKey || e.ctrlKey || e.metaKey) {
            pickCard(store.cards[i], e.shiftKey);
            break;
          }
          selectLibraryRow(btn);
          editorView('edit');
          openCard(i, {refreshLibrary:false}); break;
        case 'lib-multi':
          setPicking(!picked); break;
        case 'lib-all': case 'lib-invert': case 'lib-clear':
          pickList(act); break;
        case 'lib-copy':
          duplicateCards(pickedCards()); break;
        case 'lib-export':
          exportLibrary(pickedCards(), '所选卡片'); break;
        case 'lib-delete':
          confirmDelete(pickedCards()); break;
        case 'lib-del':
          confirmDelete([state]); break;
        case 'lib-dup':
          libFilter = 'all'; $('#libSearch').value = '';
          editorView('edit'); dupCard(); break;
        case 'lib-up':
          moveCard(+btn.dataset.i, -1); break;
        case 'lib-down':
          moveCard(+btn.dataset.i, 1); break;
        case 'import':
          editorView('edit');
          editing = 'face';
          libFilter = 'all';
          $('#libSearch').value = '';
          importJSON();
          break;
        case 'lib-new': {
          const md = btn.dataset.mode;
          libFilter = 'all'; $('#libSearch').value = '';
          editorView('edit'); editing = 'face';
          if (visibleCard({mode:md})) addCard(md === 'gun' ? blankGun() : {mode:md});
          break;
        }
        case 'sheet':
          exportSheet();
          break;
        case 'sheet-all':
          sheetSel = {};
          renderSheetOptions(); break;
        case 'sheet-none':
          sheetSel = {};
          store.cards.forEach(c => { sheetSel[c.id] = false; });
          renderSheetOptions(); break;
        case 'pick-tab':
          pickerTab = btn.dataset.tab;
          pickerQuery = '';
          $('#pkGrid').scrollTop = 0;
          renderPanel({refreshLibrary:false});
          break;
        case 'upload':
          pickImage();
          break;
        case 'icon':
          state.iconSrc = btn.dataset.src;
          state.dlhEn = '';            /* 换图标即重置英文名，改回自动取值 */
          if (!state.iconByTheme) state.iconByTheme = {};
          if (isPreset(state.iconSrc)) {
            state.iconByTheme[state.theme] = state.iconSrc;
            state.iconLocked = false;
          }
          renderPanel(); scheduleRender(); break;
        case 'icon-clear':
          state.iconSrc = '';
          state.iconLocked = false;
          renderPanel(); scheduleRender(); break;
        case 'stat-add':
          state.stats.push('');
          renderPanel(); scheduleRender();
          focusLast('#statList input', state.stats.length - 1);
          break;
        case 'stat-del':
          state.stats.splice(i, 1); renderPanel(); scheduleRender(); break;
        case 'stat-up':
          if (i > 0) { const a = state.stats; [a[i - 1], a[i]] = [a[i], a[i - 1]]; renderPanel(); scheduleRender(); }
          break;
        case 'stat-down':
          if (i < state.stats.length - 1) { const a = state.stats; [a[i + 1], a[i]] = [a[i], a[i + 1]]; renderPanel(); scheduleRender(); }
          break;
        case 'block-add':
          state.blocks.push(newBlock(btn.dataset.kind));
          renderPanel(); scheduleRender();
          break;
        case 'block-del':
          state.blocks.splice(i, 1); renderPanel(); scheduleRender(); break;
        case 'block-up':
          if (i > 0) { const a = state.blocks; [a[i - 1], a[i]] = [a[i], a[i - 1]]; renderPanel(); scheduleRender(); }
          break;
        case 'block-down':
          if (i < state.blocks.length - 1) { const a = state.blocks; [a[i + 1], a[i]] = [a[i], a[i + 1]]; renderPanel(); scheduleRender(); }
          break;
        case 'box-add':
          state.blocks[i].boxes.push(newBox()); renderPanel(); scheduleRender(); break;
        case 'box-del':
          state.blocks[i].boxes.splice(+btn.dataset.x, 1); renderPanel(); scheduleRender(); break;
      }
    });
  }

  function focusLast(sel, idx) {
    const els = document.querySelectorAll(sel);
    if (els[idx]) els[idx].focus();
  }

  /* ---------- 上传图标 ---------- */
  function pickImage() {
    const target = state, gun = target.mode === 'gun';
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const key = 'custom:' + Date.now();
        const im = new Image();
        im.onerror = () => toast('无法读取图片');
        im.onload = () => {
          if (target !== state) return;
          IMAGES[key] = im;
          IMG[key] = r.result;
          if (gun) Object.assign(target,{gunArt:key,gunData:r.result});
          else Object.assign(target,{iconSrc:key,iconData:r.result,iconLocked:true});
          renderPanel();
          scheduleRender();
        };
        im.src = r.result;
      };
      r.readAsDataURL(f);
    };
    inp.click();
  }

  /* =========================================================
     导出 / 导入
     ========================================================= */
  function fileName(ext) {
    const t = String(state.title || 'deadlock-card').replace(/[\\/:*?"<>|\s]+/g, '_');
    return t + '_' + state.theme + '.' + ext;
  }

  function download(blob, name) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url; a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }

  /* ---------- 拼盘导出：多张卡合成一张横向图（固定黑底） ---------- */
  const SHEET_SCALE = 0.5;
  const SHEET_GAP = 22;
  const SHEET_MARGIN = 44;

  let sheetSel = {};               /* 卡 id -> 是否勾选（缺省=勾选） */
  let SHEET_COUNT = 8;             /* 每张拼盘放几张 */
  let SHEET_ROWS = 2;              /* 排几行（列数由张数 ÷ 行数得出，保证横版） */

  function sheetCards() {
    return orderedCards().map(e => e.c).filter(c => sheetSel[c.id] !== false).slice(0,SHEET_COUNT);
  }

  function sheetGrid(cards, rows) {
    const n = cards.length;
    const cols = Math.ceil(Math.max(1,n)/rows);
    const slots = cards.map(card => {
      const [w,h] = cardSize(card);
      return {w:w*SHEET_SCALE,h:h*SHEET_SCALE};
    });
    let y = SHEET_MARGIN, width = 0;
    for (let i=0;i<slots.length;i+=cols) {
      const line = slots.slice(i,i+cols);
      const height = Math.max(...line.map(slot=>slot.h));
      const span = line.reduce((sum,slot)=>sum+slot.w+SHEET_GAP,-SHEET_GAP);
      width = Math.max(width,span);
      let x = SHEET_MARGIN-span/2;
      for (const slot of line) {
        slot.x = x;
        slot.y = y+(height-slot.h)/2;
        x += slot.w+SHEET_GAP;
      }
      y += height+SHEET_GAP;
    }
    for (const slot of slots) slot.x += width/2;
    const w = width+2*SHEET_MARGIN, h = y+SHEET_MARGIN-SHEET_GAP;
    return {n,rows,cols,w,h,land:w>h,slots};
  }

  function allowedRows(cards) {
    const out = [1,2,3].filter(r => r<=cards.length && sheetGrid(cards,r).land);
    return out.length ? out : [1];
  }

  function pickRows(ok, wanted) {
    return ok.indexOf(wanted) >= 0 ? wanted : ok[ok.length - 1];
  }

  function sheetInfo(cards, rows) {
    if (!cards.length) return '请选择卡片';
    const g = sheetGrid(cards, rows);
    return g.n + ' 张 · ' + g.cols + ' 列 × ' + g.rows + ' 行 · ' + g.w + '×' + g.h +
      (g.land ? '（横版）' : '（竖版）');
  }

  function ensureImagesFor(list) {
    const keys = new Set();
    list.forEach(c => {
      const key = cardImage(c), data = cardImageData(c);
      if (data && /^custom:/.test(key)) IMG[key] = data;
      if (key && !IMAGES[key]) keys.add(key);
    });
    return Promise.all([artworkReady,...Array.from(keys,loadImage)]);
  }

  async function exportSheet() {
    const list = sheetCards();
    if (list.length < 1) { toast('先勾选要拼的卡'); return; }
    await ensureImagesFor(list);

    const g = sheetGrid(list, pickRows(allowedRows(list), SHEET_ROWS));

    const W = g.w;
    const H = g.h;

    const sheet = document.createElement('canvas');
    sheet.width = W;
    sheet.height = H;
    const sc = sheet.getContext('2d');
    if (BG_BLACK) {
      sc.fillStyle = '#000000';
      sc.fillRect(0, 0, W, H);
    }

    const tmp = document.createElement('canvas');
    tmp.width = CARD_W;
    tmp.height = CARD_H;
    const tc = tmp.getContext('2d');

    const prevState = state;
    for (let i = 0; i < list.length; i++) {
      const card = list[i];
      state = card;                       /* paintCard 内部会读 state 做图标兜底 */
      paintCard(tc, card);
      const {x,y,w,h} = g.slots[i];
      sc.drawImage(tmp,x,y,w,h);
    }
    state = prevState;

    sheet.toBlob(b => {
      download(b, 'DL拼盘_' + list.length + '张_' + W + 'x' + H + '.png');
      toast('已导出拼盘 · ' + list.length + ' 张 · ' + W + '×' + H);
    }, 'image/png');
  }

  async function exportPNG() {
    await ensureImagesFor([state]);
    paintCard(ctx, state);
    canvas.toBlob(b => { download(b, fileName('png')); toast('已导出 PNG · '+canvas.width+'×'+canvas.height); }, 'image/png');
  }

  async function exportJPG() {
    await ensureImagesFor([state]);
    paintCard(ctx, state);
    const t = document.createElement('canvas');
    const {width:w,height:h} = canvas;
    t.width = w; t.height = h;
    const c = t.getContext('2d');
    const g = c.createRadialGradient(w / 2, h * 0.42, 100, w / 2, h * 0.5, Math.max(w,h) * 0.85);
    g.addColorStop(0, '#22252c');
    g.addColorStop(1, '#0a0b0e');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.drawImage(canvas, 0, 0);
    t.toBlob(b => { download(b, fileName('jpg')); toast('已导出 JPG · 深色底'); }, 'image/jpeg', 0.94);
  }

  async function copyPNG() {
    try {
      await ensureImagesFor([state]);
      paintCard(ctx, state);
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('卡片图片已复制到剪贴板');
    } catch (e) {
      toast('复制失败：' + (e && e.message ? e.message : e));
    }
  }

  function exportJSON() {
    const data = JSON.stringify(state, null, 2);
    download(new Blob([data], { type: 'application/json' }), fileName('json'));
    toast('已导出工程 JSON');
  }

  function exportLibrary(cards, name) {
    const pack = {format:'DLH-cards-1', cards, active:Math.max(0,cards.indexOf(state))};
    download(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}), '异锁之心-' + name + '.json');
  }

  function importJSON() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = async () => {
        try {
          const data = JSON.parse(r.result);
          if (data?.format === 'DLH-cards-1' && Array.isArray(data.cards)) {
            mergeLibrary(data);
            return toast('已合并卡库');
          }
          const obj = readCard(data);
          if (!visibleCard(obj)) return toast('装备卡功能暂未开放，当前卡未更改');
          replaceActive(obj);
          toast('工程已载入当前卡');
        } catch (err) { toast('JSON 解析失败：' + err.message); }
      };
      r.readAsText(f);
    };
    inp.click();
  }

  /* =========================================================
     卡片库：多张卡 + 自动保存
     ========================================================= */
  const STORE_KEY = 'dlcard.store.v2';
  const LEGACY_KEY = 'dlcard.state.v1';
  let store = { cards: [], active: 0 };
  let BG_BLACK = false;            /* 总开关：单张导出与拼盘共用 */
  let _saveTimer = null;
  let saved = '', source = null, readError = false;
  const serialize = () => JSON.stringify({ cards: store.cards, active: store.active, bgBlack: BG_BLACK });

  function readCard(value) {
    if (!value || typeof value.title !== 'string' || !Object.hasOwn(THEMES, value.theme)) throw Error('卡片格式错误');
    const c = normalizeDLH({ ...defaultState(), ...value });
    if (c.gunArt != null || c.mode === 'gun') {
      if (c.gunArt !== '' && !gunKeys.includes(c.gunArt) && !(typeof c.gunArt === 'string' && /^custom:[a-zA-Z0-9_-]+$/.test(c.gunArt)
          && /^data:image\/[\w.+-]+;base64,[\w+/=]+$/.test(c.gunData))) throw Error('枪械插画格式错误');
      for (const key of ['gunGroup','gunModel','gunAttr','gunGrip','gunRange','gunDamage','gunTags','gunNotes']) {
        c[key] = String(c[key] ?? '');
      }
    }
    if (!Array.isArray(c.blocks)) c.blocks = [];
    if (!Array.isArray(c.stats)) c.stats = [];
    if (typeof c.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(c.id)) c.id = newCardId();
    if (typeof c.iconSrc !== 'string' || !/^[a-zA-Z0-9_:-]*$/.test(c.iconSrc) ||
        (c.iconData && !/^data:image\/[\w.+-]+;base64,[\w+/=]+$/.test(c.iconData))) throw Error('卡片图标格式错误');
    if (!c.iconByTheme || typeof c.iconByTheme !== 'object') c.iconByTheme = {};
    for (const theme of Object.keys(THEMES)) {
      if (!isPreset(c.iconByTheme[theme])) delete c.iconByTheme[theme];
    }
    for (const k of ['rarityColor', 'badgeColor']) {
      if (!/^#[a-f0-9]{6}$/i.test(c[k])) c[k] = defaultState()[k];
    }
    for (const b of c.blocks) {
      b.kind = b.kind === 'active' ? 'active' : 'passive';
      if (!Array.isArray(b.boxes)) b.boxes = [];
    }
    return c;
  }

  // 桌面只读卡库。仅编辑或合并卡片时写回，并检测其他标签页的修改。
  function flushLibrary() {
    clearTimeout(_saveTimer);
    const data = serialize();
    if (data === saved) {
      $('#saveState').textContent = readError ? '卡库读取异常' : '自动保存';
      return true;
    }
    try {
      if (readError || localStorage.getItem(STORE_KEY) !== source) {
        $('#saveState').textContent = '未保存';
        toast('卡库数据冲突，请先导出备份再刷新，原库未覆盖');
        return false;
      }
      localStorage.setItem(STORE_KEY, data);
      saved = source = data;
      $('#saveState').textContent = '已保存';
      return true;
    } catch {
      $('#saveState').textContent = '未保存';
      toast('卡库未保存，请导出备份并检查浏览器存储空间');
      return false;
    }
  }

  function mergeLibrary(library, {refresh = true} = {}) {
    const added = library.cards.map(readCard);
    const previous = store;
    const empty = store.cards.length === 0;
    const next = [...store.cards];
    const ids = new Map(next.map(c => [c.id, c]));
    for (const card of added) {
      if (ids.has(card.id)) {
        if (JSON.stringify(ids.get(card.id)) === JSON.stringify(card)) continue;
        card.id = newCardId();
      }
      ids.set(card.id,card);
      next.push(card);
    }
    if (!next.length) return;
    store = { cards: next, active: empty ? library.active | 0 : store.active };
    const before = BG_BLACK;
    if (empty && 'bgBlack' in library) BG_BLACK = !!library.bgBlack;
    ensureStore();
    if (!flushLibrary()) {
      store = previous;
      BG_BLACK = before;
      ensureStore();
      throw Error('卡库未合并，请检查可用空间或刷新后重试');
    }
    if (refresh && !$('#app').hidden) refreshWorkshop();
  }

  function newCardId() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function makeCard(seed) {
    const c = normalizeDLH(Object.assign(defaultState(), seed || {}));
    c.id = newCardId();
    return c;
  }
  function ensureStore() {
    if (!visibleCard(store.cards[store.active])) store.active = store.cards.findIndex(visibleCard);
    state = store.cards[store.active] || { ...defaultState(), mode:'dlh' };
  }

  function saveLocal() {
    clearTimeout(_saveTimer);
    $('#saveState').textContent = '保存中';
    _saveTimer = setTimeout(flushLibrary, 350);
  }

  function loadLocal() {
    try {
      const raw = source = localStorage.getItem(STORE_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && Array.isArray(o.cards)) {
          store.cards = o.cards.map((c, i) => normalizeDLH({ ...defaultState(), ...c, id: c.id || 'old-' + i }));
          store.active = Math.min(Math.max(0, o.active | 0), store.cards.length - 1);
          BG_BLACK = !!o.bgBlack;
          state = store.cards[store.active];
          return true;
        }
        throw Error('无效的卡片库');
      }
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        store.cards = [{ ...makeCard(JSON.parse(legacy)), id: 'legacy-v1' }];
        store.active = 0;
        state = store.cards[0];
        return true;
      }
    } catch (e) {
      readError = true;
      toast('无法读取本地卡库，已禁止覆盖');
    }
    return false;
  }

  /* 把当前 state 换成一个新的对象，同时写回卡片库 */
  function replaceActive(obj) {
    if (picked) setPicking(false);
    if (store.active < 0) return addCard(obj);
    const next = normalizeDLH(Object.assign(defaultState(), obj));
    next.id = (state && state.id) || newCardId();
    store.cards[store.active] = next;
    state = next;
    ensureIconData();
    renderPanel();
    scheduleRender();
    return next;
  }

  function openCard(i, options) {
    if (!visibleCard(store.cards[i])) return;
    store.active = i;
    state = store.cards[i];
    ensureIconData();
    renderPanel(options);
    scheduleRender();
  }

  function addCard(seed) {
    const c = makeCard(seed);
    store.cards.push(c);
    store.active = store.cards.length - 1;
    state = c;
    ensureIconData();
    renderPanel();
    scheduleRender();
    return c;
  }

  function dupCard() {
    const c = makeCard(JSON.parse(JSON.stringify(state)));
    store.cards.splice(store.active + 1, 0, c);
    store.active += 1;
    state = c;
    renderPanel();
    scheduleRender();
    toast('已复制当前卡');
  }

  function moveCard(i, dir) {
    const a = store.cards;
    let j = i + dir;
    while (a[j] && a[j].mode !== a[i].mode) j += dir;
    if (!a[j]) return;
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
    if (store.active === i) store.active = j;
    else if (store.active === j) store.active = i;
    renderPanel();
    scheduleRender();
  }

  function commitCards(cards, active, resetFilter = false) {
    const previous = store;
    store = {cards, active:cards.indexOf(active)};
    ensureStore();
    if (!flushLibrary()) {
      store = previous;
      ensureStore();
      return false;
    }
    if (picked) setPicking(false);
    if (resetFilter) {
      libFilter = 'all';
      $('#libSearch').value = '';
    }
    refreshWorkshop();
    return true;
  }

  function duplicateCards(cards) {
    const copies = new Map(cards.map(c => [c,makeCard(structuredClone(c))]));
    const next = store.cards.flatMap(c => copies.has(c) ? [c,copies.get(c)] : [c]);
    const first = libraryRows.find(({c}) => copies.has(c));
    if (commitCards(next, copies.get(first?.c || cards[0]), !first)) toast('已复制 ' + cards.length + ' 张卡片');
  }

  function confirmDelete(cards) {
    const title = picked ? '删除所选的 ' + cards.length + ' 张卡片？' : '删除当前卡片？';
    confirmEdit(title, () => {
      const remove = new Set(cards), current = state, deleted = [];
      const left = store.cards.filter((c,i) => {
        if (!remove.has(c)) return true;
        deleted.push({c,i});
        return false;
      });
      const hasResults = libraryRows.some(({c}) => !remove.has(c));
      let active = current;
      if (remove.has(current)) {
        const order = hasResults ? libraryRows : orderedCards();
        const index = order.findIndex(({c}) => c === current);
        active = order.slice(index+1).find(({c}) => !remove.has(c))?.c ||
          order.slice(0,index).reverse().find(({c}) => !remove.has(c))?.c;
      }
      if (!commitCards(left, active, !hasResults)) return;
      const fallback = state;
      toast('已删除 ' + deleted.length + ' 张卡片', () => {
        if (store.cards !== left) return toast('卡库已更改，无法撤销');
        const restored = store.cards.slice();
        for (const {c,i} of deleted) restored.splice(i,0,c);
        if (commitCards(restored, state === fallback && remove.has(current) ? current : state)) {
          toast('已恢复 ' + deleted.length + ' 张卡片');
        }
      });
    }, cards);
  }

  function ensureIconData() {
    return ensureImagesFor([state]);
  }

  /* =========================================================
     初始化
     ========================================================= */
  const cardBack = card => IMG['cardback_' + card.mode] || IMG.cardback;
  /* CARD3D */
  function bindCardPreview() {
    const wrap = $('.canvas-wrap'), pose = $('#cardPose'), turn = $('#cardTurn');
    const toggle = $('#toggle3D'), flip = $('#flipCard'), back = $('.preview-back img');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let enabled, reversed = false, activeCard, activeMode, activeBack;
    let angle = 0, drag = null;
    function showBack(value, direction = 1) {
      if (value !== reversed) angle += direction * 180;
      drag = null;
      turn.classList.toggle('dragging', false);
      turn.style.setProperty('--turn', angle + 'deg');
      reversed = value;
      turn.classList.toggle('reversed', value);
      flip.setAttribute('aria-pressed', String(value));
      canvas.setAttribute('aria-hidden', String(value));
      back.setAttribute('aria-hidden', String(!value));
    }
    function sync(card) {
      if (!enabled) return;
      if (activeCard !== card.id || activeMode !== card.mode) {
        activeCard = card.id;
        activeMode = card.mode;
        showBack(false);
        const src = cardBack(card);
        if (src !== activeBack) back.src = activeBack = src;
        pose.classList.toggle('sideways', card.mode === 'gun' && !IMG.cardback_gun);
      }
      const [w,h] = cardSize(card);
      const zoom = $('.zoom .on').dataset.zoom;
      const trim = card.fullBleed ? 0 : MARGIN;
      pose.style.setProperty('--ratio', w / h);
      pose.style.setProperty('--back-ratio', (w - 2*trim) / (h - 2*trim));
      pose.style.setProperty('--zoom-width', (zoom === 'fit' ? w : w * Number(zoom) / 100) + 'px');
      pose.style.setProperty('--mx', (trim * 100 / w) + '%');
      pose.style.setProperty('--my', (trim * 100 / h) + '%');
    }
    function reset() { poseCard(pose,-.32,-.25); }
    function setEnabled(value) {
      enabled = value;
      toggle.setAttribute('aria-pressed', String(enabled));
      flip.hidden = !enabled;
      wrap.classList.toggle('is-3d', enabled);
      showBack(false);
      reset();
      sync(state);
    }
    toggle.onclick = () => { setEnabled(!enabled); updateStatus(); };
    setEnabled(true);
    flip.onclick = () => showBack(!reversed);
    pose.addEventListener('pointerdown', e => {
      if (!enabled || !e.isPrimary || e.button !== 0) return;
      pose.setPointerCapture(e.pointerId);
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, width:pose.clientWidth};
    });
    pose.addEventListener('pointermove', e => {
      if (drag && drag.id === e.pointerId) {
        const dx = e.clientX - drag.x;
        if (!drag.axis && Math.max(Math.abs(dx), Math.abs(e.clientY-drag.y)) > 7)
          drag.axis = Math.abs(dx) > Math.abs(e.clientY-drag.y) ? 'x' : 'y';
        if (drag.axis === 'x' && !reduced.matches) {
          dragCard(turn, angle, dx, drag.width);
        }
        return;
      }
      if (!enabled || reduced.matches || e.pointerType === 'touch') return;
      followCard(pose, e);
    });
    pose.addEventListener('pointerup', e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const tap = !drag.axis && Math.hypot(dx,dy) <= 8;
      const swipe = drag.axis === 'y' ? 0 : flipDirection(dx, dy, drag.width);
      showBack(tap || swipe ? !reversed : reversed, swipe || 1);
    });
    const cancel = e => { if (drag?.id === e.pointerId) showBack(reversed); };
    pose.addEventListener('pointercancel', cancel);
    pose.addEventListener('lostpointercapture', cancel);
    pose.addEventListener('pointerleave', reset);
    return {sync};
  }

  function bindWorkshop() {
    document.querySelectorAll('#app [data-glyph]').forEach(el => el.innerHTML = glyph(el.dataset.glyph));
    $('.stage-city').src = window.__DESK_ART__.background;
    $('.workshop-mark').src = IMG.dlh_mark;
    $('.workshop-word').src = IMG.dlh_word;
    $('.stage-seal').innerHTML = occultSeal();
    $('#panel').style.setProperty('--foil', 'url(' + IMG.pricetag_legendary + ')');
    for (const [key,theme] of Object.entries(THEMES)) {
      $('#panel').style.setProperty('--header-' + key, 'url(' + IMG[theme.header] + ')');
    }
    bindOfficialPacks();
    preview3D = bindCardPreview();
    const closeMenus = except => {
      for (const m of document.querySelectorAll('.project-menu[open]')) if (m !== except) m.open = false;
    };
    document.addEventListener('click',e => closeMenus(e.target.closest('.project-menu')));
    document.addEventListener('keydown',e => { if (e.key === 'Escape') closeMenus(); });
    if (!EQUIPMENT_ENABLED) {
      document.querySelectorAll('[data-mode="wiki"],[data-filter="wiki"]').forEach(el => el.remove());
    }
    $('#workspace').addEventListener('click', e => {
      const b = e.target.closest('[data-top]');
      if (!b) return;
      closeMenus();
      switch (b.dataset.top) {
        case 'sheet': editorView('edit'); editorPart('sheet'); break;
        case 'png': exportPNG(); break;
        case 'copy': copyPNG(); break;
        case 'jpg': exportJPG(); break;
        case 'json-out': exportJSON(); break;
        case 'json-in': importJSON(); break;
        case 'library-out': exportLibrary(orderedCards().map(({c}) => c), '卡库'); break;
        case 'reset':
          confirmEdit('重置当前卡片？',() => {
            replaceActive(state.mode === 'gun' ? blankGun() : {mode:state.mode});
            toast('已重置当前卡');
          });
          break;
        case 'desk': case 'grant':
          if (b.dataset.top === 'grant' && state.mode === 'gun') return;
          if (!flushLibrary()) return;
          if (picked) setPicking(false);
          if ($('#toast button')) {
            $('#toast').classList.remove('show');
            $('#toast').replaceChildren();
          }
          window.dispatchEvent(new CustomEvent('return-table', { detail: b.dataset.top === 'grant' ? state.id : null }));
          break;
      }
    });

    document.querySelectorAll('.zoom button').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('.zoom button').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        const z = b.dataset.zoom;
        preview3D.sync(state);
        $('.canvas-wrap').classList.toggle('magnified',z !== 'fit');
        if (z === 'fit') {
          canvas.style.width = ''; canvas.style.height = '';
          canvas.style.maxHeight = '';
        } else {
          canvas.style.maxHeight = 'none';
          canvas.style.width = (canvas.width / 100 * parseFloat(z)) + 'px';
          canvas.style.height = 'auto';
        }
      });
    });
  }

  function openWorkshop() {
    if (!preview3D) {
      bindPanel();
      bindWorkshop();
    }
    $('#app').hidden = false;
    document.title = '卡牌工坊 · 异锁之心';
    refreshWorkshop();
  }

  function refreshWorkshop() {
    ensureIconData();
    renderPanel();
    requestPreview();
  }

  async function prepareArtwork() {
    const images = loadImages();
    try { await document.fonts.ready; } catch (e) { }
    /* 确保所有字重真正就绪 */
    try {
      await Promise.all([
        document.fonts.load('600 40px "Oracle"', 'Aa1%中'),
        document.fonts.load('500 40px "Oracle"', 'Aa1%中'),
        document.fonts.load('500 40px "SGH"', '中文字体测试'),
        document.fonts.load('600 40px "SGH"', '中文字体测试'),
        document.fonts.load('300 40px "SGH"', '中文字体测试'),
        document.fonts.load('400 40px "SGHR"', '中文字体测试'),
        document.fonts.load('600 40px "SGHR"', '中文字体测试')
      ]);
    } catch (e) { }
    await images;
  }

  async function init() {
    const preview = /[?&]card(=|&|$)/.test(location.search);
    const mm = /[?&]mode=(wiki|dlh)/.exec(location.search);
    if (preview || mm) $('#desk').hidden = true;
    artworkReady = prepareArtwork();
    if (preview || mm || location.protocol === 'file:') await artworkReady;
    else artworkReady.then(requestPreview);
    loadLocal();
    ensureStore();
    if (mm && visibleCard({mode:mm[1]})) {
      const index = store.cards.findIndex(c => c.mode === mm[1]);
      if (index >= 0) state = store.cards[store.active = index];
    }
    saved = serialize();
    $('#saveState').textContent = readError ? '卡库读取异常' : '自动保存';
    window.addEventListener('pagehide', () => { if (!$('#app').hidden) flushLibrary(); });
    window.addEventListener('storage', e => {
      if (e.key !== STORE_KEY || !e.newValue || serialize() !== saved || readError) return;
      if (!loadLocal()) return;
      if (picked) setPicking(false);
      ensureStore();
      saved = serialize();
      if (!$('#app').hidden) refreshWorkshop();
    });
    if (preview && store.active >= 0) {
      const pm = /[?&]paras=(\d+)/.exec(location.search);
      const im2 = /[?&]icon=([a-z0-9_]+)/.exec(location.search);
      if (im2 && IMG[im2[1]]) state[state.mode==='gun' ? 'gunArt' : 'iconSrc'] = im2[1];
      const tm2 = /[?&]tier=(\d)/.exec(location.search);
      if (tm2) state.dlhTier = Math.max(1, Math.min(5, parseInt(tm2[1], 10)));
      if (pm && state.mode === 'dlh') {
        const n = Math.max(1, Math.min(9, parseInt(pm[1], 10) || 1));
        state.dlhBody = new Array(n + 1).join(state.dlhBody + NL + NL).trim();
      }
      /* ?theme=spirit 走一遍真实的“切模板”逻辑，便于验证图标自动切换 */
      const tm = /[?&]theme=(\w+)/.exec(location.search);
      if (tm && THEMES[tm[1]]) setTheme(tm[1]);
      await ensureIconData();
      document.documentElement.style.cssText = 'height:auto;overflow:visible;background:#15171b';
      document.body.style.cssText = 'margin:0;height:auto;overflow:visible;background:#15171b';
      document.body.appendChild(canvas);
      canvas.style.cssText = 'width:' + cardSize(state)[0] + 'px;height:' + cardSize(state)[1] + 'px;max-height:none;max-width:none';
      paintCard(ctx, state);
      window.__DL_READY__ = true;
      return;
    }
    if (preview || mm) openWorkshop();
    window.__DL_READY__ = true;
    window.dispatchEvent(new Event('library-ready'));
  }

  window.__DL_ERRS__ = [];
  window.addEventListener('error', e => { window.__DL_ERRS__.push(String(e.message)); });

  window.addEventListener('DOMContentLoaded', init);

  /* 供自动化/调试使用 */
  window.__DL__ = {
    effects:DLH_EFFECTS, effectIcons,
    guns: officialPacks[1].cards,
    tierLabel, visibleCard, cardBack, poseCard, themeSymbol,
    getState: () => state,
    setState: s => { replaceActive(s); },
    store: () => store,
    library: () => JSON.parse(serialize()),
    readCard, mergeLibrary, defaultState, download, toast, openWorkshop,
    async preview(target, card, {black = false} = {}) {
      await ensureImagesFor([card]);
      paintCard(target.getContext('2d',{alpha:!black}), { ...card, fullBleed:true, transparentPreview:!black });
    },
    render: () => { const r = paintCard(ctx, state); return r; },
    exportPNG, exportJPG, copyPNG, THEMES
  };
})();

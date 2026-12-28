  /* ---------- 拼盘导出：多张卡合成一张横向图（固定黑底） ---------- */
  const SHEET_SLOT = 750;          /* 每格宽度（卡片原尺寸的一半） */
  const SHEET_GAP = 22;
  const SHEET_MARGIN = 44;

  function ensureImagesFor(list) {
    const keys = [];
    list.forEach(c => { if (c.iconSrc && !IMAGES[c.iconSrc] && IMG[c.iconSrc]) keys.push(c.iconSrc); });
    const uniq = keys.filter((k, i) => keys.indexOf(k) === i);
    return Promise.all(uniq.map(k => new Promise(res => {
      const im = new Image();
      im.onload = () => { IMAGES[k] = im; res(); };
      im.onerror = () => res();
      im.src = IMG[k];
    })));
  }

  async function exportSheet(count, cols) {
    const list = store.cards.slice(0, Math.min(count, store.cards.length));
    if (list.length < 2) { toast('卡片库里至少要两张卡才能拼盘'); return; }
    await ensureImagesFor(list);

    const rows = Math.ceil(list.length / cols);
    const slotH = Math.round(SHEET_SLOT * CARD_H / CARD_W);
    const W = SHEET_MARGIN * 2 + cols * SHEET_SLOT + (cols - 1) * SHEET_GAP;
    const H = SHEET_MARGIN * 2 + rows * slotH + (rows - 1) * SHEET_GAP;

    const sheet = document.createElement('canvas');
    sheet.width = W;
    sheet.height = H;
    const sc = sheet.getContext('2d');
    sc.fillStyle = '#000000';
    sc.fillRect(0, 0, W, H);

    const tmp = document.createElement('canvas');
    tmp.width = CARD_W;
    tmp.height = CARD_H;
    const tc = tmp.getContext('2d');

    const prevState = state;
    for (let i = 0; i < list.length; i++) {
      const card = list[i];
      state = card;                       /* paintCard 内部会读 state 做图标兜底 */
      paintCard(tc, Object.assign({}, card, { bgBlack: true }));
      const r = Math.floor(i / cols);
      const c = i % cols;
      sc.drawImage(tmp, SHEET_MARGIN + c * (SHEET_SLOT + SHEET_GAP),
        SHEET_MARGIN + r * (slotH + SHEET_GAP), SHEET_SLOT, slotH);
    }
    state = prevState;

    sheet.toBlob(b => {
      download(b, 'DL拼盘_' + list.length + '张_' + W + 'x' + H + '.png');
      toast('已导出拼盘 · ' + list.length + ' 张 · ' + W + '×' + H);
    }, 'image/png');
  }


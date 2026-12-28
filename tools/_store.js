  /* =========================================================
     卡片库：多张卡 + 自动保存
     ========================================================= */
  const STORE_KEY = 'dlcard.store.v2';
  const LEGACY_KEY = 'dlcard.state.v1';
  let store = { cards: [], active: 0 };
  let _saveTimer = null;

  function newCardId() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function makeCard(seed) {
    const c = Object.assign(defaultState(), seed || {});
    c.id = newCardId();
    return c;
  }
  function ensureStore() {
    if (!store.cards.length) {
      store.cards = [makeCard({})];
      store.active = 0;
    }
    if (!store.cards[store.active]) store.active = 0;
    state = store.cards[store.active];
  }

  function saveLocal() {
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ cards: store.cards, active: store.active }));
      } catch (e) { /* 忽略：file:// 下可能不可用 / 容量超限 */ }
    }, 500);
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && Array.isArray(o.cards) && o.cards.length) {
          store.cards = o.cards.map(c => Object.assign(defaultState(), c));
          store.active = Math.min(Math.max(0, o.active | 0), store.cards.length - 1);
          state = store.cards[store.active];
          return true;
        }
      }
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        store.cards = [makeCard(JSON.parse(legacy))];
        store.active = 0;
        state = store.cards[0];
        return true;
      }
    } catch (e) { /* 忽略 */ }
    return false;
  }

  /* 把当前 state 换成一个新的对象，同时写回卡片库 */
  function replaceActive(obj, keepView) {
    const next = Object.assign(defaultState(), obj);
    next.id = (state && state.id) || newCardId();
    if (keepView && state) { next.cjkFont = state.cjkFont; next.autoFit = state.autoFit; next.density = state.density; }
    store.cards[store.active] = next;
    state = next;
    renderPanel();
    scheduleRender();
    return next;
  }

  function openCard(i) {
    if (i < 0 || i >= store.cards.length) return;
    store.active = i;
    state = store.cards[i];
    ensureIconData().then(() => { renderPanel(); scheduleRender(); });
    renderPanel();
    scheduleRender();
    saveLocal();
  }

  function addCard(seed) {
    const c = makeCard(seed);
    store.cards.push(c);
    store.active = store.cards.length - 1;
    state = c;
    renderPanel();
    scheduleRender();
    saveLocal();
    return c;
  }

  function dupCard() {
    const c = makeCard(JSON.parse(JSON.stringify(state)));
    store.cards.splice(store.active + 1, 0, c);
    store.active += 1;
    state = c;
    renderPanel();
    scheduleRender();
    saveLocal();
    toast('已复制当前卡');
  }

  function delCard(i) {
    if (store.cards.length <= 1) { toast('至少保留一张卡'); return; }
    store.cards.splice(i, 1);
    if (store.active > i) store.active -= 1;
    if (store.active >= store.cards.length) store.active = store.cards.length - 1;
    state = store.cards[store.active];
    renderPanel();
    scheduleRender();
    saveLocal();
  }


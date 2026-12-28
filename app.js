/* ==========================================================================
   不眠之桌 · 公告板逻辑
   --------------------------------------------------------------------------
   不依赖任何框架。团位数据来自 sessions.js，本机张贴的启事存在 localStorage。
   这个文件通常不需要改：要改内容，去 sessions.js，或用页面里的「张贴启事」。
   ========================================================================== */
(function () {
  "use strict";

  var BOARD = window.BOARD || { issue: "01", updated: "", sessions: [] };
  var SAMPLES = Array.isArray(BOARD.sessions) ? BOARD.sessions.slice() : [];
  var STORAGE_KEY = "nts.board.v1";

  var STATUS_RANK = { open: 0, soon: 1, full: 2, closed: 3 };
  var STATUS_LABEL = { open: "招募中", soon: "即将开团", full: "已满员", closed: "已结团" };

  var state = { status: "all", system: "all", q: "" };
  var store = loadStore();
  var currentId = null;
  var lastFocus = null;
  var searchTimer = null;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ------------------------------------------------------------ 存储 */
  function loadStore() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!parsed || typeof parsed !== "object") throw new Error("empty");
      return {
        custom: Array.isArray(parsed.custom) ? parsed.custom : [],
        seatDelta: parsed.seatDelta && typeof parsed.seatDelta === "object" ? parsed.seatDelta : {},
        signups: parsed.signups && typeof parsed.signups === "object" ? parsed.signups : {}
      };
    } catch (e) {
      return { custom: [], seatDelta: {}, signups: {} };
    }
  }
  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      toast("浏览器存储不可用，这次改动只在当前页面生效");
    }
  }

  /* ------------------------------------------------------------ 小工具 */
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function debounce(fn, ms) {
    return function () {
      var args = arguments;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { fn.apply(null, args); }, ms);
    };
  }

  /* ------------------------------------------------------------ 数据整理 */
  function decorate(s, index) {
    var seats = clamp(Math.round(Number(s.seats) || 5), 1, 20);
    var delta = Number(store.seatDelta[s.id]) || 0;
    var taken = clamp((Number(s.taken) || 0) + delta, 0, seats);
    var status = s.status || "open";
    if (status !== "closed" && taken >= seats) status = "full";
    return {
      id: s.id || "tmp-" + index,
      title: s.title || "未命名团",
      system: s.system || "其他",
      module: s.module || "",
      dm: s.dm || "",
      accent: s.accent || "blue",
      status: status,
      seats: seats,
      taken: taken,
      free: seats - taken,
      time: s.time || "",
      duration: s.duration || "",
      place: s.place || "",
      tone: s.tone || "",
      tags: Array.isArray(s.tags) ? s.tags.filter(Boolean) : [],
      pitch: s.pitch || "",
      contact: s.contact || "",
      cover: s.cover || "assets/covers/02-broadway.jpg",
      featured: !!s.featured,
      custom: !SAMPLES.some(function (x) { return x.id === s.id; }),
      no: index + 1
    };
  }

  function allSessions() {
    return SAMPLES.concat(store.custom).map(decorate);
  }

  function matches(s) {
    if (state.status !== "all" && s.status !== state.status) return false;
    if (state.system !== "all" && s.system !== state.system) return false;
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    var hay = [s.title, s.system, s.module, s.dm, s.tone, s.pitch, s.place, s.tags.join(" ")].join(" ").toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function statusText(s) {
    if (s.status === "open") return s.free > 0 ? "招募中 · 余 " + s.free + " 席" : "招募中";
    return STATUS_LABEL[s.status] || s.status;
  }

  /* ------------------------------------------------------------ 渲染：统计 */
  function renderStats() {
    var all = allSessions();
    var recruiting = all.filter(function (s) { return s.status === "open" || s.status === "soon"; });
    var seats = recruiting.reduce(function (n, s) { return n + s.free; }, 0);
    var taken = all.reduce(function (n, s) { return n + s.taken; }, 0);
    var map = { open: recruiting.length, seats: seats, taken: taken, tables: all.length };
    Object.keys(map).forEach(function (key) {
      var el = $('[data-stat="' + key + '"]');
      if (el) el.textContent = pad2(map[key]);
    });
  }

  function renderIssue() {
    var issue = String(BOARD.issue || "01");
    var label = $(".issue");
    if (label) label.textContent = "第 " + issue + " 期";
    var plate = $("#heroPlate");
    if (plate) plate.textContent = "TRPG 开团公告板 · 第 " + issue + " 期";
    var updated = $("#updatedLabel");
    if (updated) {
      updated.textContent = (BOARD.updated ? "Updated " + BOARD.updated + " · " : "") + "第 " + issue + " 期";
    }
    var footer = $("#footerIssue");
    if (footer) footer.textContent = "Issue " + issue;
  }

  /* ------------------------------------------------------------ 渲染：推荐 */
  var featuredId = null;
  function renderFeature() {
    var section = $("#feature");
    var pool = allSessions().filter(function (s) { return s.status !== "closed"; });
    if (!pool.length) { section.hidden = true; return; }
    var feat = pool.filter(function (s) { return s.featured; })[0] || pool.filter(function (s) { return s.status === "open"; })[0] || pool[0];
    featuredId = feat.id;
    section.hidden = false;

    var bg = $("#featureBg");
    bg.style.backgroundImage = 'url("' + feat.cover.replace(/"/g, "") + '")';
    $("#featureFlag").textContent = feat.featured ? "本周推荐" : "本期头桌";
    $("#featureKicker").textContent = "Table " + pad2(feat.no) + " · " + feat.system;
    $("#featureTitle").textContent = feat.title;
    $("#featureQuote").textContent = feat.pitch;
    var featureNo = $("#featureNo");
    if (featureNo) featureNo.textContent = pad2(feat.no);
    $("#featureMeta").innerHTML =
      '<div><dt>时间</dt><dd>' + esc(feat.time) + "</dd></div>" +
      '<div><dt>形式</dt><dd>' + esc(feat.place || "待定") + "</dd></div>" +
      '<div><dt>席位</dt><dd>' + feat.taken + " / " + feat.seats + "</dd></div>" +
      '<div><dt>状态</dt><dd style="color:var(--accent)">' + esc(statusText(feat)) + "</dd></div>";
    section.setAttribute("data-accent", feat.accent);
  }

  /* ------------------------------------------------------------ 渲染：筛选 */
  function renderChips() {
    var all = allSessions();
    var systems = [];
    all.forEach(function (s) {
      if (systems.indexOf(s.system) === -1) systems.push(s.system);
    });
    var html = ['<button class="chip' + (state.system === "all" ? " is-active" : "") + '" data-system="all" aria-pressed="' + (state.system === "all") + '">全部系统</button>'];
    systems.forEach(function (sys) {
      var n = all.filter(function (s) { return s.system === sys; }).length;
      html.push(
        '<button class="chip' + (state.system === sys ? " is-active" : "") + '" data-system="' + esc(sys) + '" aria-pressed="' + (state.system === sys) + '">' +
        esc(sys) + '<span class="chip__n">' + n + "</span></button>"
      );
    });
    $("#systemChips").innerHTML = html.join("");
  }

  function renderCounts() {
    var all = allSessions();
    var base = all.filter(function (s) {
      if (state.system !== "all" && s.system !== state.system) return false;
      var q = state.q.trim().toLowerCase();
      if (!q) return true;
      return [s.title, s.system, s.module, s.dm, s.tone, s.pitch, s.tags.join(" ")].join(" ").toLowerCase().indexOf(q) !== -1;
    });
    var counts = { all: base.length, open: 0, soon: 0, full: 0, closed: 0 };
    base.forEach(function (s) { counts[s.status] = (counts[s.status] || 0) + 1; });
    Object.keys(counts).forEach(function (key) {
      var el = $('[data-count="' + key + '"]');
      if (el) el.textContent = String(counts[key]).padStart(2, "0");
    });
  }

  function syncStations() {
    $$(".station").forEach(function (btn) {
      var active = btn.getAttribute("data-status") === state.status;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  /* ------------------------------------------------------------ 渲染：卡片 */
  function cardHTML(s, i) {
    var dots = "";
    for (var d = 0; d < s.seats; d++) {
      dots += '<i class="' + (d < s.taken ? "is-on" : "") + '"></i>';
    }
    var subParts = [];
    if (s.module) subParts.push(s.module);
    if (s.dm) subParts.push("主持 " + s.dm);
    if (s.place && !s.module) subParts.push(s.place);
    var stamp = s.status === "full" ? "FULL" : s.status === "closed" ? "CLOSED" : "";
    var systemBadge = Array.from(s.system)[0] || "?";
    var meta = [
      ["时间", s.time],
      ["时长", s.duration || "待定"],
      ["形式", s.place || "待定"],
      ["席位", s.taken + " / " + s.seats]
    ];

    return (
      '<article class="poster" data-id="' + esc(s.id) + '" data-accent="' + esc(s.accent) + '" tabindex="0" role="button" aria-label="查看启事：' + esc(s.title) + '" style="--i:' + i + '">' +
        '<div class="poster__cover">' +
          '<img class="poster__img" src="' + esc(s.cover) + '" alt="" loading="lazy" decoding="async">' +
          '<div class="poster__tint"></div><div class="poster__shade"></div>' +
          '<div class="poster__no"><span class="plate plate--sm plate--accent">第 ' + pad2(s.no) + ' 桌</span></div>' +
          '<div class="poster__status"><span class="flag flag--' + esc(s.status) + '">' + esc(statusText(s)) + "</span></div>" +
          '<div class="poster__system"><span class="pill"><span class="pill__badge">' + esc(systemBadge) + "</span>" + esc(s.system) + "</span></div>" +
          '<div class="poster__idx">' + pad2(s.no) + "</div>" +
          (stamp ? '<div class="poster__stamp">' + stamp + "</div>" : "") +
        "</div>" +
        '<div class="poster__body">' +
          '<h3 class="poster__title">' + esc(s.title) + "</h3>" +
          (subParts.length ? '<p class="poster__sub">' + esc(subParts.join(" · ")) + "</p>" : "") +
          '<p class="poster__pitch">' + esc(s.pitch) + "</p>" +
          '<dl class="meta">' +
            meta.map(function (row) {
              return "<div><dt>" + row[0] + "</dt><dd>" + esc(row[1]) + "</dd></div>";
            }).join("") +
          "</dl>" +
          (s.tags.length ? '<ul class="tags">' + s.tags.slice(0, 4).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
        "</div>" +
        '<div class="poster__foot">' +
          '<span class="seats"><span class="seats__dots">' + dots + "</span>" + s.taken + " / " + s.seats + "</span>" +
          '<span class="poster__open">查看启事 <svg width="14" height="10" viewBox="0 0 14 10" fill="none" aria-hidden="true"><path d="M1 5h11M8.5 1.5 12 5l-3.5 3.5" stroke="currentColor" stroke-width="1.7"/></svg></span>' +
        "</div>" +
      "</article>"
    );
  }

  function renderGrid() {
    var list = allSessions().filter(matches);
    list.sort(function (a, b) {
      var d = (STATUS_RANK[a.status] || 0) - (STATUS_RANK[b.status] || 0);
      return d !== 0 ? d : a.no - b.no;
    });
    $("#grid").innerHTML = list.map(cardHTML).join("");
    $("#empty").hidden = list.length > 0;
  }

  function renderTools() {
    var n = store.custom.length;
    var note = $("#toolsNote");
    if (note) note.textContent = n ? "本机已张贴 " + n + " 张启事 · 导出备份可换设备继续用" : "本机已张贴 0 张启事";
    $("#clearBtn").disabled = n === 0;
    $("#exportBtn").disabled = n === 0;
  }

  function render() {
    renderIssue();
    renderStats();
    renderFeature();
    renderChips();
    renderCounts();
    syncStations();
    renderGrid();
    renderTools();
  }

  /* ------------------------------------------------------------ 弹窗 */
  function messageFor(s) {
    var labels = s.tags.length ? s.tags.join(" / ") : "—";
    return [
      "【招募】" + s.title + " ｜ " + s.system,
      "时间：" + (s.time || "待定") + (s.duration ? "（" + s.duration + "）" : ""),
      "形式：" + (s.place || "待定"),
      "席位：" + s.taken + " / " + s.seats + "（" + statusText(s) + "）",
      "主持：" + (s.dm || "—") + " ｜ 联系：" + (s.contact || "—"),
      "背景叙述：" + s.pitch,
      "标签：" + labels,
      "—— 不眠之桌 · 第 " + (BOARD.issue || "01") + " 期"
    ].join("\n");
  }

  function joinMessage(s, data) {
    return [
      "你好，我想报名《" + s.title + "》（" + (s.time || "时间待定") + "）。",
      "昵称：" + (data.nick || ""),
      "联系方式：" + (data.contact || ""),
      "跑团经验：" + (data.exp || ""),
      "想说的话：" + (data.note || "—"),
      "（来自不眠之桌 · 第 " + pad2(s.no) + " 桌）"
    ].join("\n");
  }

  function openModal(id) {
    var s = allSessions().filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    currentId = id;
    lastFocus = document.activeElement;
    syncHash(id);

    var panel = $(".modal__panel");
    panel.setAttribute("data-accent", s.accent);
    $("#modalImg").src = s.cover;
    $("#modalImg").alt = s.title + " 的封面";
    $("#modalCoverLabel").innerHTML = '<span class="plate plate--sm plate--accent">第 ' + pad2(s.no) + " 桌</span>";

    var meta = [
      ["时间", s.time || "待定"],
      ["时长", s.duration || "待定"],
      ["形式", s.place || "待定"],
      ["席位", s.taken + " / " + s.seats]
    ];
    var saved = store.signups[s.id] || {};
    var isFull = s.status === "full" || s.status === "closed";
    var systemBadge = Array.from(s.system)[0] || "?";

    $("#modalContent").innerHTML =
      '<div class="modal__kicker">' +
        '<span class="pill"><span class="pill__badge">' + esc(systemBadge) + "</span>" + esc(s.system) + "</span>" +
        '<span class="flag flag--' + esc(s.status) + '">' + esc(statusText(s)) + "</span>" +
        (s.custom ? '<span class="flag flag--closed">我的启事</span>' : "") +
      "</div>" +
      '<h2 class="modal__title" id="modalTitle">' + esc(s.title) + "</h2>" +
      '<p class="modal__sub">' + esc([s.module, s.dm ? "主持 " + s.dm : "", s.tone].filter(Boolean).join(" · ") || s.system) + "</p>" +
      '<p class="modal__pitch" id="modal-pitch">' + esc(s.pitch) + "</p>" +
      '<dl class="meta modal__meta">' +
        meta.map(function (row) { return "<div><dt>" + row[0] + "</dt><dd>" + esc(row[1]) + "</dd></div>"; }).join("") +
      "</dl>" +
      (s.tags.length ? '<ul class="tags modal__tags">' + s.tags.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
      '<dl class="contact"><dt>联系主持</dt><dd><span>' + esc(s.contact || "未填写") + '</span>' +
        '<button class="copy-mini" type="button" data-copy-contact>复制</button></dd></dl>' +
      '<div class="modal__join">' +
        "<h4>报名上车</h4>" +
        "<p>" + (isFull
          ? "这张桌子已经坐满（或已收档）。可以复制下方的报名格式，联系主持排队等一个空位。"
          : "填好之后复制，发给主持就算递了申请。信息只留在你这台设备上，不会上传到任何地方。") + "</p>" +
        '<form class="form__grid" data-join-form novalidate>' +
          '<label class="field"><span>昵称</span><input name="nick" maxlength="20" value="' + esc(saved.nick || "") + '" placeholder="怎么称呼你"></label>' +
          '<label class="field"><span>联系方式</span><input name="contact" maxlength="40" value="' + esc(saved.contact || "") + '" placeholder="QQ / 微信 / Discord"></label>' +
          '<label class="field"><span>跑团经验</span><select name="exp">' +
            ["第一次跑", "跑过几次", "老手"].map(function (v) {
              return '<option value="' + v + '"' + (saved.exp === v ? " selected" : "") + ">" + v + "</option>";
            }).join("") +
          "</select></label>" +
          '<label class="field"><span>一句话</span><input name="note" maxlength="60" value="' + esc(saved.note || "") + '" placeholder="想玩什么 / 有什么忌口"></label>' +
          '<div class="modal__actions field--full">' +
            '<button class="btn btn--primary btn--sm" type="submit">复制报名格式</button>' +
            '<button class="btn btn--ghost btn--sm" type="button" data-seat' + (isFull ? " disabled" : "") + ">本机占个位</button>" +
            '<button class="btn btn--ghost btn--sm" type="button" data-copy-recruit>复制招募文案</button>' +
          "</div>" +
        "</form>" +
      "</div>" +
      '<div class="modal__danger">' +
        (s.custom ? '<button class="link-danger" type="button" data-delete>撤下这张启事</button>' : "<span></span>") +
        '<span class="form__hint">第 ' + pad2(s.no) + " 桌 · 已上车 " + s.taken + " / " + s.seats + "</span>" +
      "</div>";

    var modal = $("#modal");
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");
    var closeBtn = panel;
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeModal() {
    var modal = $("#modal");
    if (modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-locked");
    currentId = null;
    syncHash(null);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  /* 深链接：#t-<id> 可直接打开某张启事 */
  function syncHash(id) {
    try {
      var base = location.href.split("#")[0];
      history.replaceState(null, "", id ? base + "#t-" + encodeURIComponent(id) : base);
    } catch (e) {
      /* file:// 下某些浏览器不允许改地址，忽略 */
    }
  }
  function hashId() {
    var m = /^#t-(.+)$/.exec(location.hash || "");
    return m ? decodeURIComponent(m[1]) : null;
  }

  /* ------------------------------------------------------------ 复制 / 提示 */
  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 2800);
  }

  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(fallback()); });
        return;
      }
      resolve(fallback());
      function fallback() {
        try {
          var ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.cssText = "position:fixed;top:-1000px;left:0;opacity:0";
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          var ok = document.execCommand("copy");
          document.body.removeChild(ta);
          return ok;
        } catch (e) {
          return false;
        }
      }
    });
  }

  function notifyCopy(ok, what) {
    toast(ok ? what + "已复制，去粘贴给主持吧" : "复制失败，请手动选中文字");
  }

  /* ------------------------------------------------------------ 表单：张贴 */
  function handlePostSubmit(e) {
    e.preventDefault();
    var form = e.currentTarget;
    var fd = new FormData(form);
    var required = { title: "团名", time: "开团时间", contact: "联系方式", pitch: "背景叙述" };
    var missing = null;

    $$(".field", form).forEach(function (field) { field.classList.remove("field--error"); });
    Object.keys(required).forEach(function (key) {
      var input = form.elements[key];
      if (!input) return;
      if (!String(fd.get(key) || "").trim()) {
        input.closest(".field").classList.add("field--error");
        if (!missing) missing = { input: input, label: required[key] };
      }
    });
    if (missing) {
      toast("还有必填项没填：" + missing.label);
      missing.input.focus();
      return;
    }

    var seats = clamp(Math.round(Number(fd.get("seats")) || 5), 1, 20);
    var taken = clamp(Math.round(Number(fd.get("taken")) || 0), 0, seats);
    var tags = String(fd.get("tags") || "").split(/[,，、]/).map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 6);

    var session = {
      id: "c" + Date.now().toString(36),
      title: String(fd.get("title")).trim(),
      system: String(fd.get("system") || "其他").trim() || "其他",
      module: String(fd.get("module") || "").trim(),
      dm: String(fd.get("dm") || "").trim(),
      accent: String(fd.get("accent") || "blue"),
      status: String(fd.get("status") || "open"),
      seats: seats,
      taken: taken,
      time: String(fd.get("time")).trim(),
      duration: String(fd.get("duration") || "").trim(),
      place: String(fd.get("place") || "").trim(),
      tone: "",
      tags: tags,
      pitch: String(fd.get("pitch")).trim(),
      contact: String(fd.get("contact")).trim(),
      cover: String(fd.get("cover") || "assets/covers/02-broadway.jpg"),
      featured: false
    };

    store.custom.push(session);
    saveStore();
    form.reset();
    state.status = "all";
    state.system = "all";
    state.q = "";
    $("#search").value = "";
    render();
    toast("启事已贴上墙 · 记得导出备份");

    requestAnimationFrame(function () {
      var el = $('#grid .poster[data-id="' + session.id + '"]');
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
      }
    });
  }

  /* ------------------------------------------------------------ 导入导出 */
  function exportBackup() {
    if (!store.custom.length) { toast("还没有本机启事可以导出"); return; }
    var payload = {
      app: "不眠之桌",
      issue: BOARD.issue,
      exportedAt: new Date().toISOString(),
      custom: store.custom,
      seatDelta: store.seatDelta
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "不眠之桌-启事备份-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    toast("备份已导出");
  }

  function importBackup(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(String(reader.result)); } catch (e) { toast("这个文件不是有效的 JSON"); return; }
      var arr = Array.isArray(data) ? data : (data.custom || data.sessions || []);
      if (!Array.isArray(arr) || !arr.length) { toast("文件里没有找到启事"); return; }
      var added = 0;
      arr.forEach(function (item) {
        if (!item || !item.title) return;
        if (SAMPLES.concat(store.custom).some(function (x) { return x.id === item.id; })) return;
        item.id = item.id || "i" + Date.now().toString(36) + added;
        store.custom.push(item);
        added++;
      });
      if (data && data.seatDelta && typeof data.seatDelta === "object") {
        Object.assign(store.seatDelta, data.seatDelta);
      }
      saveStore();
      render();
      toast(added ? "导入了 " + added + " 张启事" : "没有新的启事可导入");
    };
    reader.readAsText(file, "utf-8");
  }

  /* ------------------------------------------------------------ 事件绑定 */
  function bind() {
    /* 筛选 */
    $$(".station").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.status = btn.getAttribute("data-status");
        syncStations();
        renderGrid();
        renderCounts();
      });
    });

    $("#systemChips").addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      state.system = btn.getAttribute("data-system");
      renderChips();
      renderGrid();
      renderCounts();
    });

    $("#search").addEventListener("input", debounce(function (e) {
      state.q = e.target.value;
      renderGrid();
      renderCounts();
    }, 140));

    $("#resetFilters").addEventListener("click", function () {
      state.status = "all";
      state.system = "all";
      state.q = "";
      $("#search").value = "";
      syncStations();
      renderChips();
      renderGrid();
      renderCounts();
    });

    /* 卡片 */
    function openFromEvent(e) {
      var card = e.target.closest(".poster");
      if (!card) return;
      openModal(card.getAttribute("data-id"));
    }
    $("#grid").addEventListener("click", openFromEvent);
    $("#grid").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var card = e.target.closest(".poster");
      if (!card) return;
      e.preventDefault();
      openModal(card.getAttribute("data-id"));
    });

    /* 推荐横幅 */
    $("#featureOpen").addEventListener("click", function () {
      if (featuredId) openModal(featuredId);
    });

    /* 弹窗关闭 */
    $("#modal").addEventListener("click", function (e) {
      if (e.target.closest("[data-close]")) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!$("#modal").hidden) closeModal();
    });

    /* 弹窗内：报名、复制、占位、删除 */
    var modalContent = $("#modalContent");

    modalContent.addEventListener("click", function (e) {
      var s = allSessions().filter(function (x) { return x.id === currentId; })[0];
      if (!s) return;

      var copyContact = e.target.closest("[data-copy-contact]");
      if (copyContact) {
        copyText(s.contact || "").then(function (ok) { notifyCopy(ok, "联系方式"); });
        return;
      }
      var copyRecruit = e.target.closest("[data-copy-recruit]");
      if (copyRecruit) {
        copyText(messageFor(s)).then(function (ok) { notifyCopy(ok, "招募文案"); });
        return;
      }
      var seatBtn = e.target.closest("[data-seat]");
      if (seatBtn) {
        if (s.status === "full" || s.status === "closed") { toast("已经满员了，先联系主持排队吧"); return; }
        store.seatDelta[s.id] = (Number(store.seatDelta[s.id]) || 0) + 1;
        saveStore();
        renderStats();
        renderGrid();
        renderCounts();
        openModal(s.id);
        toast("本机占位 +1 · 记得把报名信息发给主持");
        return;
      }
      var del = e.target.closest("[data-delete]");
      if (del) {
        if (!window.confirm("确定要撤下《" + s.title + "》这张启事吗？")) return;
        store.custom = store.custom.filter(function (x) { return x.id !== s.id; });
        saveStore();
        closeModal();
        render();
        toast("启事已从墙上撤下");
      }
    });

    modalContent.addEventListener("submit", function (e) {
      var form = e.target.closest("[data-join-form]");
      if (!form) return;
      e.preventDefault();
      var s = allSessions().filter(function (x) { return x.id === currentId; })[0];
      if (!s) return;
      var fd = new FormData(form);
      var data = {
        nick: String(fd.get("nick") || "").trim(),
        contact: String(fd.get("contact") || "").trim(),
        exp: String(fd.get("exp") || "").trim(),
        note: String(fd.get("note") || "").trim()
      };
      if (!data.nick) { toast("先写个昵称吧"); form.elements.nick.focus(); return; }
      store.signups[s.id] = data;
      saveStore();
      copyText(joinMessage(s, data)).then(function (ok) { notifyCopy(ok, "报名信息"); });
    });

    /* 张贴表单 */
    $("#postForm").addEventListener("submit", handlePostSubmit);
    $("#postForm").addEventListener("reset", function () {
      setTimeout(function () {
        $$("#postForm .field").forEach(function (f) { f.classList.remove("field--error"); });
      }, 0);
    });

    /* 备份工具 */
    $("#exportBtn").addEventListener("click", exportBackup);
    $("#importBtn").addEventListener("click", function () { $("#importFile").click(); });
    $("#importFile").addEventListener("change", function (e) {
      importBackup(e.target.files && e.target.files[0]);
      e.target.value = "";
    });
    $("#clearBtn").addEventListener("click", function () {
      if (!store.custom.length) return;
      if (!window.confirm("撤下所有本机张贴的启事？示例团位不会受影响。")) return;
      store.custom = [];
      saveStore();
      render();
      toast("本机启事已清空");
    });
    $("#resetBtn").addEventListener("click", function () {
      if (!window.confirm("恢复示例数据？会清空本机张贴的启事和本机占位记录。")) return;
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      store = { custom: [], seatDelta: {}, signups: {} };
      render();
      toast("已恢复示例团位");
    });

    /* 卡片图片加载失败时给一个底色 */
    $("#grid").addEventListener(
      "error",
      function (e) {
        if (e.target && e.target.tagName === "IMG") e.target.style.visibility = "hidden";
      },
      true
    );
  }

  /* ------------------------------------------------------------ 入场动效 */
  function initReveal() {
    var items = $$(".reveal");
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });
    /* 保险：无论如何，4 秒后让所有内容都可见 */
    setTimeout(function () {
      items.forEach(function (el) { el.classList.add("is-in"); });
    }, 4000);
  }

  /* ------------------------------------------------------------ 启动 */
  render();
  initReveal();
  bind();

  var initialHash = hashId();
  if (initialHash) {
    setTimeout(function () { openModal(initialHash); }, 80);
  }
  window.addEventListener("hashchange", function () {
    var id = hashId();
    if (id) {
      openModal(id);
    } else if (!$("#modal").hidden) {
      closeModal();
    }
  });
})();

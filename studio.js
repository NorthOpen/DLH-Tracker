/* ==========================================================================
   不眠之桌 · 公告工坊 —— 编辑逻辑
   --------------------------------------------------------------------------
   表单 ⇄ state ⇄ canvas 三向同步；文案自动存本机，导出为 2 倍 PNG。
   ========================================================================== */
(function () {
  "use strict";

  var STORE_KEY = "nts.poster.v2";
  var PREVIEW_SCALE = 1.4;
  var EXPORT_SCALE = 2;

  var DEFAULTS = {
    brand: "不眠之桌",
    issue: "07",
    title: "雾中来信",
    highlight: "来信",
    subtitle: "一封寄给三十年前死者的信，被塞进了你今晚的邮筒；信封上是你的笔迹，邮戳却是明天。",
    system: "COC 7E",
    status: "open",
    taken: 3,
    seats: 5,
    time: "10/25 周六 20:00",
    duration: "约 4 小时",
    place: "线上 · Discord + Owlbear",
    dm: "老柯",
    contact: "QQ 8724 0061",
    pitch:
      "伦敦的雾比往常厚。信里只有一句话：别去码头。你们要在天亮前弄清楚，是谁在用你的名字寄信，又是谁在三十年前替你收了尾。钟楼敲过十二下，邮筒会自己打开——这一次，别空手回来。\n沿着河岸往北，第三个路口右转，会看见一盏不该在午夜亮着的灯。灯下的人自称是你们之中某位的旧识，他手里也有一封同样的信。信上说，你们只剩下一个晚上，而码头那边已经有人在等了。",
    tags: "新手友好, 语音团, 调查向",
    cta: "私信主持报名",
    accent: "blue",
    art: "seaport",
    customArt: "",
    footer: "",
  };

  var FIELD_NAMES = [
    "brand", "issue", "title", "highlight", "subtitle", "system", "status",
    "taken", "seats", "time", "duration", "place", "dm", "contact", "pitch",
    "tags", "cta", "footer",
  ];

  var state = loadState();
  var format = "portrait";
  var imgCache = new Map();
  var saveTimer = null;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var canvas = $("#preview");
  var form = $("#editor");
  var toastTimer = null;

  /* ------------------------------------------------------------ 存取 */
  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
    } catch (e) {}
    return Object.assign({}, DEFAULTS);
  }
  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      var hint = $("#savehint");
      if (hint) hint.textContent = "已自动保存 · 本机";
    } catch (e) {
      var hint = $("#savehint");
      if (hint) hint.textContent = "无法写入浏览器存储";
    }
  }
  function queueSave() {
    clearTimeout(saveTimer);
    var hint = $("#savehint");
    if (hint) hint.textContent = "保存中…";
    saveTimer = setTimeout(saveState, 250);
  }

  /* ------------------------------------------------------------ 提示 */
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 2600);
  }

  /* ------------------------------------------------------------ 图片 */
  function loadImage(src) {
    if (imgCache.has(src)) return imgCache.get(src);
    var p = new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
    imgCache.set(src, p);
    return p;
  }

  function currentSrc() {
    if (state.customArt) return state.customArt;
    var art = (window.POSTER_ART || {})[state.art];
    return art ? art.src : "";
  }

  /* ------------------------------------------------------------ 渲染 */
  var renderSeq = 0;
  function splitTags(text) {
    return String(text || "")
      .split(/[,，、/]/)
      .map(function (t) { return t.trim(); })
      .filter(Boolean)
      .slice(0, 6);
  }

  function renderPreview() {
    var seq = ++renderSeq;
    var src = currentSrc();
    loadImage(src).then(function (img) {
      if (seq !== renderSeq) return;
      var data = Object.assign({}, state, {
        tags: splitTags(state.tags),
        _img: img,
      });
      window.Poster.render(canvas, data, format, PREVIEW_SCALE);
      canvas.setAttribute(
        "aria-label",
        "公告预览：" + (state.title || "未命名团") + "，" + (state.system || "TRPG") + "，" + (state.time || "")
      );
      updateDim();
    });
  }

  function updateDim() {
    var size = window.Poster.SIZES[format];
    var label = format === "portrait" ? "竖版 2:3" : "横版 16:9";
    $("#dim").textContent =
      label + " · " + size.w + " × " + size.h + " · 导出 " + size.w * EXPORT_SCALE + " × " + size.h * EXPORT_SCALE;
  }

  /* ------------------------------------------------------------ 表单 */
  function syncForm() {
    FIELD_NAMES.forEach(function (name) {
      var el = form.elements[name];
      if (!el) return;
      el.value = state[name] == null ? "" : state[name];
    });
    syncSwatches();
    syncArtGrid();
    validateHighlight();
  }

  function readField(el) {
    var name = el.name;
    if (name === "taken" || name === "seats") {
      var n = Number(el.value);
      return isNaN(n) ? 0 : n;
    }
    return el.value;
  }

  /* 高亮词不在标题里时给个橙色下划线提醒 */
  function validateHighlight() {
    var el = form.elements.highlight;
    if (!el) return;
    var bad = !!state.highlight && String(state.title || "").indexOf(state.highlight) === -1;
    var field = el.closest(".field");
    if (field) field.classList.toggle("field--warn", bad);
    el.title = bad ? "高亮词不在标题里，海报上不会出现记号笔" : "";
  }

  function bindForm() {
    FIELD_NAMES.forEach(function (name) {
      var el = form.elements[name];
      if (!el) return;
      var handler = function () {
        state[name] = readField(el);
        if (name === "title" || name === "highlight") validateHighlight();
        queueSave();
        renderPreview();
      };
      el.addEventListener("input", handler);
      if (el.tagName === "SELECT") el.addEventListener("change", handler);
    });
  }

  /* ------------------------------------------------------------ 线路色 */
  function syncSwatches() {
    $$(".swatch").forEach(function (btn) {
      btn.classList.toggle("is-on", btn.getAttribute("data-accent") === state.accent);
      btn.setAttribute("aria-pressed", btn.getAttribute("data-accent") === state.accent ? "true" : "false");
    });
  }

  function bindSwatches() {
    $("#swatches").addEventListener("click", function (e) {
      var btn = e.target.closest(".swatch");
      if (!btn) return;
      state.accent = btn.getAttribute("data-accent");
      syncSwatches();
      queueSave();
      renderPreview();
    });
  }

  /* ------------------------------------------------------------ 背景图 */
  function buildArtGrid() {
    var art = window.POSTER_ART || {};
    var html = Object.keys(art)
      .map(function (key) {
        return (
          '<button type="button" class="art" data-art="' + key + '" title="' + art[key].label + '">' +
          '<img src="' + art[key].src + '" alt="' + art[key].label + '" loading="lazy">' +
          "<span>" + art[key].label + "</span></button>"
        );
      })
      .join("");
    $("#artgrid").innerHTML = html;
  }

  function syncArtGrid() {
    $$(".art").forEach(function (btn) {
      var on = !state.customArt && btn.getAttribute("data-art") === state.art;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function bindArt() {
    $("#artgrid").addEventListener("click", function (e) {
      var btn = e.target.closest(".art");
      if (!btn) return;
      state.art = btn.getAttribute("data-art");
      state.customArt = "";
      syncArtGrid();
      queueSave();
      renderPreview();
    });

    $("#artFile").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      if (!/^image\//.test(file.type)) {
        toast("请选择图片文件");
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        state.customArt = String(reader.result);
        syncArtGrid();
        queueSave();
        renderPreview();
        toast("已换上你的图");
      };
      reader.readAsDataURL(file);
    });
  }

  /* ------------------------------------------------------------ 版式 */
  function setFormat(next) {
    format = next;
    $$(".seg button").forEach(function (btn) {
      var on = btn.getAttribute("data-format") === format;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("#stage").setAttribute("data-format", format);
    renderPreview();
  }

  function bindFormat() {
    $$(".seg button").forEach(function (btn) {
      btn.addEventListener("click", function () { setFormat(btn.getAttribute("data-format")); });
    });
  }

  /* ------------------------------------------------------------ 导出 */
  function buildData() {
    return loadImage(currentSrc()).then(function (img) {
      return Object.assign({}, state, {
        tags: splitTags(state.tags),
        _img: img,
      });
    });
  }

  function safeName() {
    var title = String(state.title || "开团公告").replace(/\s+/g, "");
    var brand = String(state.brand || "不眠之桌").replace(/\s+/g, "");
    return (brand + "-第" + (state.issue || "01") + "期-" + title).replace(/[\\/:*?"<>|]/g, "-");
  }

  function toBlob(cv, type) {
    return new Promise(function (resolve) {
      cv.toBlob(
        function (blob) { resolve(blob); },
        type === "png" ? "image/png" : "image/jpeg",
        type === "png" ? undefined : 0.92
      );
    });
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function renderFull(fmt, type) {
    return buildData().then(function (data) {
      var off = document.createElement("canvas");
      window.Poster.render(off, data, fmt, EXPORT_SCALE);
      return toBlob(off, type || "jpg");
    });
  }

  function saveBlob(blob, fmt, type) {
    var ext = type === "png" ? ".png" : ".jpg";
    var suffix = fmt === "portrait" ? "-竖版" : "-横版";
    download(blob, safeName() + suffix + ext);
  }

  function setBusy(busy, label) {
    ["#exportBtn", "#exportBtn2", "#exportPngBtn", "#exportAllBtn", "#copyBtn"].forEach(function (sel) {
      var el = $(sel);
      if (el) el.disabled = busy;
    });
    var btn = $("#exportBtn");
    if (btn) btn.textContent = busy ? "导出中…" : "导出 JPG";
  }

  function exportCurrent() {
    setBusy(true);
    renderFull(format, "jpg")
      .then(function (blob) {
        saveBlob(blob, format, "jpg");
        toast("JPG 已导出 · 2400 × 3600");
      })
      .catch(function () { toast("导出失败，换个浏览器试试"); })
      .then(function () { setBusy(false); });
  }

  function exportPNG() {
    setBusy(true);
    renderFull(format, "png")
      .then(function (blob) {
        saveBlob(blob, format, "png");
        toast("PNG 已导出 · 无损大图");
      })
      .catch(function () { toast("导出失败，换个浏览器试试"); })
      .then(function () { setBusy(false); });
  }

  function exportBoth() {
    setBusy(true);
    var chain = Promise.resolve();
    ["portrait", "landscape"].forEach(function (fmt) {
      chain = chain.then(function () {
        return renderFull(fmt, "jpg").then(function (blob) {
          saveBlob(blob, fmt, "jpg");
          return new Promise(function (r) { setTimeout(r, 700); });
        });
      });
    });
    chain
      .then(function () { toast("竖版和横版都导出了"); })
      .catch(function () { toast("导出失败，试试单张导出"); })
      .then(function () { setBusy(false); });
  }

  function copyImage() {
    setBusy(true);
    renderFull(format, "png")
      .then(function (blob) {
        if (!navigator.clipboard || !window.ClipboardItem) throw new Error("unsupported");
        return navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]).then(function () {
          toast("图片已复制，直接粘贴到群里");
        });
      })
      .catch(function () {
        toast("这个浏览器不支持复制图片，请用导出");
      })
      .then(function () { setBusy(false); });
  }

  function bindActions() {
    $("#exportBtn").addEventListener("click", exportCurrent);
    $("#exportBtn2").addEventListener("click", exportCurrent);
    $("#exportPngBtn").addEventListener("click", exportPNG);
    $("#exportAllBtn").addEventListener("click", exportBoth);
    $("#copyBtn").addEventListener("click", copyImage);

    $("#resetBtn").addEventListener("click", function () {
      if (!window.confirm("恢复示例文案？本机保存的内容会被覆盖。")) return;
      state = Object.assign({}, DEFAULTS);
      syncForm();
      renderPreview();
      saveState();
      toast("已恢复示例文案");
    });

    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        exportCurrent();
      }
    });
  }

  /* ------------------------------------------------------------ 启动 */
  function boot() {
    buildArtGrid();
    syncForm();
    bindForm();
    bindSwatches();
    bindArt();
    bindFormat();
    bindActions();
    setFormat("portrait");

    var fonts = [
      '900 100px BoardSerif',
      '700 100px Pulp',
      '400 100px Jost',
      '500 100px Jost',
      '700 100px Jost',
    ];
    var loads = ("fonts" in document) ? fonts.map(function (f) { return document.fonts.load(f); }) : [];
    Promise.all(loads)
      .then(function () { return document.fonts.ready; })
      .then(function () { renderPreview(); })
      .catch(function () { renderPreview(); });
  }

  boot();
})();

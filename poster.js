/* ==========================================================================
   不眠之桌 · 公告海报渲染器（Canvas）
   --------------------------------------------------------------------------
   为什么用 Canvas 而不是 CSS 截图：
   · 导出的 PNG 和预览完全一致，不依赖第三方截图库；
   · 图片全部内嵌成 data URI，file:// 直接打开也能导出（不会被跨域污染）；
   · 颗粒、撕纸边、硬阴影都能逐像素画出来。

   两个版式：
     portrait   1200 × 1800（2:3 竖版，适合群聊 / 朋友圈）
     landscape  1920 × 1080（16:9 横版，适合横幅 / 屏幕）
   ========================================================================== */
(function () {
  "use strict";

  var INK = "#070707";
  var PAPER = "#f7e9d5";
  var PAPER_70 = "rgba(247,233,213,.72)";
  var PAPER_50 = "rgba(247,233,213,.5)";
  var PAPER_38 = "rgba(247,233,213,.38)";
  var PAPER_20 = "rgba(247,233,213,.2)";
  var PAPER_12 = "rgba(247,233,213,.12)";

  var ACCENTS = {
    blue: "#60cde3",
    green: "#97da79",
    yellow: "#ffe14d",
    orange: "#dd6638",
  };

  var CN = '"BoardSerif","Noto Serif SC","Source Han Serif SC",serif';
  var SANS = '"Jost","Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  var DISP = '"Pulp","BoardSerif","Noto Serif SC",serif';

  var SIZES = {
    portrait: { w: 1200, h: 1800 },
    landscape: { w: 1920, h: 1080 },
  };

  /* ------------------------------------------------------------ 基础工具 */
  function font(ctx, weight, size, family) {
    ctx.font = weight + " " + size + "px " + family;
  }
  function spacing(ctx, px) {
    if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px";
  }
  function measure(ctx, text) {
    return ctx.measureText(text).width;
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function gap(ctx) {
    ctx.restore();
  }

  /* 中文按字断行，拉丁串成词；避免把标点甩到行首 */
  function tokenize(str) {
    var tokens = [];
    var buf = "";
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (/[A-Za-z0-9@_#\-–—./:+'&%]/.test(ch)) {
        buf += ch;
      } else {
        if (buf) {
          tokens.push(buf);
          buf = "";
        }
        tokens.push(ch);
      }
    }
    if (buf) tokens.push(buf);
    return tokens;
  }

  function wrapText(ctx, text, maxWidth) {
    var paragraphs = String(text || "").split("\n");
    var lines = [];
    var NO_LINE_START = "，。、；：！？）》」』】…·%”’";
    paragraphs.forEach(function (para, pi) {
      if (!para) {
        lines.push("");
        return;
      }
      var tokens = tokenize(para);
      var line = "";
      tokens.forEach(function (token) {
        var test = line + token;
        var isPunct = token.length === 1 && NO_LINE_START.indexOf(token) >= 0;
        if (line && measure(ctx, test) > maxWidth && !isPunct) {
          lines.push(line);
          line = token.trim() === "" ? "" : token;
        } else {
          line = test;
        }
      });
      lines.push(line);
      if (pi < paragraphs.length - 1 && !para.trim()) lines.push("");
    });
    return lines;
  }

  function clampLines(lines, max) {
    if (lines.length <= max) return lines;
    var out = lines.slice(0, max);
    out[max - 1] = out[max - 1].replace(/[，。、；：,.;:]$/, "") + "…";
    return out;
  }

  function fitTitle(ctx, text, maxW, maxH, maxLines) {
    var sizes = [196, 182, 168, 154, 142, 130, 118, 108, 98, 88, 80];
    for (var i = 0; i < sizes.length; i++) {
      var size = sizes[i];
      font(ctx, 900, size, CN);
      spacing(ctx, Math.round(size * 0.015));
      var raw = wrapText(ctx, text, maxW);
      spacing(ctx, 0);
      if (raw.length <= maxLines && raw.length * size * 1.16 <= maxH) {
        return { size: size, lines: raw, lh: size * 1.16 };
      }
    }
    var last = sizes[sizes.length - 1];
    font(ctx, 900, last, CN);
    spacing(ctx, 0);
    return { size: last, lines: clampLines(wrapText(ctx, text, maxW), maxLines), lh: last * 1.16 };
  }

  /* ------------------------------------------------------------ 装饰绘制 */
  function drawPlate(ctx, x, y, text, opt) {
    opt = opt || {};
    var bg = opt.bg || PAPER;
    var fg = opt.fg || INK;
    var size = opt.size || 22;
    var rot = opt.rot === undefined ? -1.8 : opt.rot;
    var padX = opt.padX === undefined ? 26 : opt.padX;

    ctx.save();
    font(ctx, 700, size, opt.family || CN);
    spacing(ctx, 1.5);
    var w = measure(ctx, text) + padX * 2;
    var h = opt.h || Math.round(size * 2.2);
    ctx.translate(x, y);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.transform(1, 0, -0.07, 1, 0, 0);
    /* 硬阴影 */
    ctx.fillStyle = "rgba(0,0,0,.38)";
    ctx.fillRect(7, 9, w, h);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.textBaseline = "middle";
    ctx.fillText(text, padX, h / 2 + 1);
    ctx.restore();
    return w;
  }

  function drawFlag(ctx, right, y, text, bg, fg, rot) {
    ctx.save();
    font(ctx, 700, 19, SANS);
    spacing(ctx, 1.2);
    var w = measure(ctx, text) + 40;
    var h = 46;
    ctx.translate(right - w, y);
    ctx.rotate(((rot === undefined ? 1.4 : rot) * Math.PI) / 180);
    ctx.fillStyle = "rgba(0,0,0,.4)";
    ctx.fillRect(5, 7, w, h);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w - 5, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textBaseline = "middle";
    ctx.fillText(text, 18, h / 2 + 1);
    ctx.restore();
    return w;
  }

  function drawPill(ctx, x, y, label, accent, badge) {
    ctx.save();
    var size = 22;
    font(ctx, 700, size, DISP);
    spacing(ctx, 1.6);
    while (measure(ctx, label) > 520 && size > 15) {
      size -= 1;
      font(ctx, 700, size, DISP);
    }
    var textW = measure(ctx, label);
    var h = 64;
    var w = textW + h + 34;
    ctx.fillStyle = "rgba(0,0,0,.45)";
    roundRect(ctx, x + 6, y + 7, w, h, h / 2);
    ctx.fill();
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = accent;
    ctx.stroke();
    /* badge */
    ctx.beginPath();
    ctx.arc(x + h / 2, y + h / 2, h / 2 - 9, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    font(ctx, 700, 20, DISP);
    spacing(ctx, 0);
    ctx.fillText(badge, x + h / 2, y + h / 2 + 1);
    /* label */
    ctx.textAlign = "left";
    ctx.fillStyle = PAPER;
    font(ctx, 700, size, DISP);
    spacing(ctx, 1.6);
    ctx.fillText(label, x + h + 12, y + h / 2 + 1);
    ctx.restore();
    return w;
  }

  function drawKicker(ctx, x, y, text, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((45 * Math.PI) / 180);
    ctx.fillStyle = color || "#dd6638";
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
    ctx.save();
    font(ctx, 700, 15, SANS);
    spacing(ctx, 4.6);
    ctx.fillStyle = PAPER_50;
    ctx.textBaseline = "middle";
    ctx.fillText(text.toUpperCase(), x + 22, y + 1);
    ctx.restore();
  }

  function drawTag(ctx, x, y, text, accent) {
    ctx.save();
    font(ctx, 500, 17, SANS);
    spacing(ctx, 0.5);
    var w = measure(ctx, text) + 30;
    var h = 38;
    ctx.strokeStyle = PAPER_20;
    ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(247,233,213,.62)";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 15, y + h / 2 + 1);
    ctx.restore();
    return w;
  }

  function drawTicket(ctx, x, y, w, h, items, cols) {
    ctx.save();
    ctx.fillStyle = "rgba(247,233,213,.035)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PAPER_20;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    var ratios = items.widths && items.widths.length === cols
      ? items.widths.slice()
      : new Array(cols).fill(1);
    var totalRatio = ratios.reduce(function (a, b) { return a + b; }, 0);
    var edges = [0];
    ratios.forEach(function (r) {
      edges.push(edges[edges.length - 1] + (r / totalRatio) * w);
    });
    function colStart(i) { return x + edges[i % cols]; }
    function colWidth(i) { return edges[(i % cols) + 1] - edges[i % cols]; }

    var rows = Math.ceil(items.list.length / cols);
    ctx.setLineDash([2, 7]);
    ctx.strokeStyle = PAPER_12;
    for (var c = 1; c < cols; c++) {
      ctx.beginPath();
      ctx.moveTo(x + edges[c], y + 16);
      ctx.lineTo(x + edges[c], y + h - 16);
      ctx.stroke();
    }
    if (rows > 1) {
      ctx.beginPath();
      ctx.moveTo(x + 16, y + h / 2);
      ctx.lineTo(x + w - 16, y + h / 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    items.list.forEach(function (item, i) {
      var cx = colStart(i) + 30;
      var cw = colWidth(i) - 56;
      var cy = y + Math.floor(i / cols) * (h / rows) + 28;
      font(ctx, 700, 12, SANS);
      spacing(ctx, 3);
      ctx.fillStyle = PAPER_38;
      ctx.textBaseline = "top";
      ctx.fillText(item[0].toUpperCase(), cx, cy);

      var value = item[1] == null || item[1] === "" ? "—" : String(item[1]);
      var size = rows > 1 ? 27 : 25;
      font(ctx, 900, size, CN);
      spacing(ctx, 0.5);
      while (measure(ctx, value) > cw && size > 15) {
        size -= 1;
        font(ctx, 900, size, CN);
      }
      ctx.fillStyle = PAPER;
      ctx.fillText(value, cx, cy + 22);
    });

    /* 票根打孔 */
    [x, x + w].forEach(function (px) {
      ctx.beginPath();
      ctx.arc(px, y + h / 2, 13, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.strokeStyle = PAPER_20;
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawButton(ctx, x, y, text, accent) {
    ctx.save();
    font(ctx, 700, 21, DISP);
    spacing(ctx, 1.4);
    var w = measure(ctx, text) + 92;
    var h = 64;
    ctx.translate(x, y);
    ctx.rotate((-1 * Math.PI) / 180);
    ctx.fillStyle = "rgba(0,0,0,.4)";
    ctx.fillRect(7, 8, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = INK;
    ctx.textBaseline = "middle";
    ctx.fillText(text, 26, h / 2 + 1);
    /* 箭头 */
    var ax = w - 46;
    var ay = h / 2;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + 18, ay);
    ctx.moveTo(ax + 11, ay - 7);
    ctx.lineTo(ax + 18, ay);
    ctx.lineTo(ax + 11, ay + 7);
    ctx.stroke();
    ctx.restore();
    return w;
  }

  function drawBarcode(ctx, x, y, w, h) {
    var seed = 7;
    function rnd() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    var cursor = x;
    while (cursor < x + w - 3) {
      var bw = 1 + Math.floor(rnd() * 4);
      if (rnd() > 0.42) {
        ctx.fillStyle = "rgba(247,233,213,.32)";
        ctx.fillRect(cursor, y, bw, h);
      }
      cursor += bw + 2;
    }
  }

  function drawNumeral(ctx, text, right, baseline, size, alpha) {
    ctx.save();
    font(ctx, 700, size, DISP);
    spacing(ctx, 2);
    ctx.textAlign = "right";
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "rgba(247,233,213," + (alpha === undefined ? 0.27 : alpha) + ")";
    ctx.strokeText(text, right, baseline);
    ctx.restore();
  }

  function drawTorn(ctx, y, w, height) {
    height = height || 34;
    var seed = 99;
    function rnd() {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.lineTo(w, y + height);
    var x = w;
    while (x > 0) {
      x -= 16 + rnd() * 34;
      ctx.lineTo(Math.max(0, x), y + height - rnd() * 18);
    }
    ctx.lineTo(0, y + height);
    ctx.closePath();
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
  }

  var noise = null;
  function getNoise() {
    if (noise) return noise;
    var c = document.createElement("canvas");
    c.width = c.height = 160;
    var cx = c.getContext("2d");
    var img = cx.createImageData(160, 160);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 96 + Math.random() * 140;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    noise = c;
    return c;
  }

  function drawGrain(ctx, w, h, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = alpha === undefined ? 0.07 : alpha;
    ctx.fillStyle = ctx.createPattern(getNoise(), "repeat");
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawImageCover(ctx, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width;
    var ih = img.naturalHeight || img.height;
    var scale = Math.max(w / iw, h / ih);
    var sw = w / scale;
    var sh = h / scale;
    var sx = (iw - sw) / 2;
    var sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function drawPhoto(ctx, img, x, y, w, h, accent, mode) {
    ctx.save();
    if (mode === "portrait") {
      /* 照片底边是一道撕纸边：锯齿状的裁切，下面直接是黑场 */
      var seed = 20261023;
      function rnd() {
        seed = (seed * 48271) % 2147483647;
        return seed / 2147483647;
      }
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      var base = y + h - 6;
      ctx.lineTo(x + w, base);
      var px = x + w;
      while (px > x) {
        px -= 12 + rnd() * 30;
        ctx.lineTo(Math.max(x, px), base - rnd() * 24);
      }
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
    }
    ctx.fillStyle = "#171310";
    ctx.fillRect(x, y, w, h);
    if (img) {
      ctx.filter = "grayscale(1) contrast(1.04) brightness(0.9)";
      drawImageCover(ctx, img, x, y, w, h);
      ctx.filter = "none";
      ctx.globalCompositeOperation = "color";
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, w, h);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    var g;
    if (mode === "landscape") {
      g = ctx.createLinearGradient(x, y, x + w, y);
      g.addColorStop(0, "rgba(7,7,7,.96)");
      g.addColorStop(0.42, "rgba(7,7,7,.72)");
      g.addColorStop(0.72, "rgba(7,7,7,.18)");
      g.addColorStop(1, "rgba(7,7,7,.62)");
    } else {
      g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "rgba(7,7,7,.62)");
      g.addColorStop(0.32, "rgba(7,7,7,.1)");
      g.addColorStop(0.6, "rgba(7,7,7,.28)");
      g.addColorStop(0.86, "rgba(7,7,7,.6)");
      g.addColorStop(1, "rgba(7,7,7,.82)");
    }
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    /* 底部暖光 */
    var glow = ctx.createRadialGradient(x + w * 0.5, y + h, 0, x + w * 0.5, y + h, w * 0.9);
    glow.addColorStop(0, "rgba(221,102,56,.14)");
    glow.addColorStop(1, "rgba(221,102,56,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  /* ------------------------------------------------------------ 内容片段 */
  function statusOf(d) {
    var seats = Math.max(1, Number(d.seats) || 5);
    var taken = Math.min(seats, Math.max(0, Number(d.taken) || 0));
    var free = seats - taken;
    var status = d.status || "open";
    if (status !== "closed" && free <= 0) status = "full";
    if (status === "open") return { text: free > 0 ? "招募中 · 余 " + free + " 席" : "招募中", bg: ACCENTS.green, fg: INK, tone: "open" };
    if (status === "soon") return { text: "即将开团", bg: ACCENTS.yellow, fg: INK, tone: "soon" };
    if (status === "full") return { text: "已满员", bg: "#3a352f", fg: PAPER_70, tone: "full" };
    return { text: "已结团", bg: "#26221e", fg: PAPER_50, tone: "closed" };
  }

  function drawTitle(ctx, lines, x, yTop, size, lh, highlight, accent) {
    var shadow = size * 0.14;
    lines.forEach(function (line, i) {
      var top = yTop + i * lh;
      var base = top + size * 0.86;
      var idx = highlight ? line.indexOf(highlight) : -1;
      ctx.save();
      ctx.textBaseline = "alphabetic";
      font(ctx, 900, size, CN);
      spacing(ctx, Math.round(size * 0.015));
      if (idx >= 0) {
        var pre = line.slice(0, idx);
        var preW = measure(ctx, pre);
        var hiW = measure(ctx, highlight);
        ctx.save();
        ctx.translate(x + preW - 6, top + size * 0.1);
        ctx.rotate((-1.5 * Math.PI) / 180);
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, hiW + 12, size * 0.82);
        ctx.restore();
        ctx.shadowColor = "rgba(0,0,0,.45)";
        ctx.shadowBlur = shadow;
        ctx.fillStyle = PAPER;
        ctx.fillText(pre, x, base);
        ctx.fillStyle = INK;
        ctx.fillText(highlight, x + preW, base);
        ctx.fillStyle = PAPER;
        ctx.fillText(line.slice(idx + highlight.length), x + preW + hiW, base);
      } else {
        ctx.shadowColor = "rgba(0,0,0,.45)";
        ctx.shadowBlur = shadow;
        ctx.fillStyle = PAPER;
        ctx.fillText(line, x, base);
      }
      ctx.restore();
    });
  }

  function drawSubtitle(ctx, text, x, y, maxW, maxLines, size, lh, color) {
    if (!text) return 0;
    ctx.save();
    font(ctx, 400, size, SANS);
    spacing(ctx, 0.3);
    var lines = clampLines(wrapText(ctx, text, maxW), maxLines);
    ctx.fillStyle = color || PAPER_70;
    ctx.textBaseline = "alphabetic";
    lines.forEach(function (line, i) {
      ctx.fillText(line, x, y + i * lh + size * 0.86);
    });
    ctx.restore();
    return lines.length * lh;
  }

  function drawPitch(ctx, text, x, y, maxW, maxLines, accent, size, lh) {
    if (!text) return 0;
    size = size || 23;
    lh = lh || 38;
    ctx.save();
    font(ctx, 400, size, SANS);
    spacing(ctx, 0.2);
    var lines = clampLines(wrapText(ctx, text, maxW - 26), maxLines);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y + 2, 3, lines.length * lh - 2);
    ctx.fillStyle = PAPER_70;
    ctx.textBaseline = "alphabetic";
    lines.forEach(function (line, i) {
      ctx.fillText(line, x + 24, y + i * lh + size * 0.87);
    });
    ctx.restore();
    return lines.length * lh;
  }

  /* ------------------------------------------------------------ 竖版 2:3 */
  function renderPortrait(ctx, d, img) {
    var W = 1200;
    var H = 1800;
    var accent = ACCENTS[d.accent] || ACCENTS.orange;
    var st = statusOf(d);
    var M = 76;
    var photoH = 1000;

    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, H);
    drawPhoto(ctx, img, 0, 0, W, photoH, accent, "portrait");

    /* 顶部标识 */
    drawPlate(ctx, M, 70, (d.brand || "不眠之桌") + " · 第 " + (d.issue || "01") + " 期", {
      bg: PAPER,
      fg: INK,
      size: 21,
      padX: 24,
      h: 50,
      rot: -2.2,
    });
    drawFlag(ctx, W - M, 82, st.text, st.bg, st.fg, 1.6);
    drawNumeral(ctx, String(d.issue || "01"), W - 56, 300, 190, 0.2);

    /* 系统胶囊 */
    var pillY = 336;
    drawPill(ctx, M, pillY, d.system || "TRPG", accent, (d.system || "T")[0].toUpperCase());

    /* 标题块：贴着照片底部对齐，短标题就把空间留给城市 */
    var title = fitTitle(ctx, d.title || "今晚开团", 940, 306, 2);
    font(ctx, 400, 27, SANS);
    spacing(ctx, 0.2);
    var subLines = d.subtitle ? clampLines(wrapText(ctx, d.subtitle, 900), 2) : [];
    var subH = subLines.length * 42;
    var blockH = 32 + title.lines.length * title.lh + (subLines.length ? 16 + subH : 0);
    var blockTop = Math.max(432, 934 - blockH);

    drawKicker(ctx, M, blockTop, "Session " + (d.issue || "01") + " · 开团公告", "#dd6638");
    var titleTop = blockTop + 34;
    drawTitle(ctx, title.lines, M, titleTop, title.size, title.lh, d.highlight, accent);
    var subTop = titleTop + title.lines.length * title.lh + 16;
    drawSubtitle(ctx, d.subtitle, M, subTop, 900, 2, 27, 42, PAPER_70);

    /* 元信息票根 */
    var metaY = 1056;
    drawTicket(
      ctx,
      M,
      metaY,
      W - M * 2,
      160,
      {
        accent: accent,
        list: [
          ["时间", d.time],
          ["形式", d.place],
          ["席位", (Number(d.taken) || 0) + " / " + (Number(d.seats) || 5)],
          ["时长", d.duration],
        ],
      },
      2
    );

    /* 背景叙述：给到六行 */
    if (d.pitch && d.pitch.trim()) {
      drawKicker(ctx, M, 1238, "背景 · The Story", accent);
      drawPitch(ctx, d.pitch, M, 1266, W - M * 2, 6, accent, 25, 39);
    }

    /* 标签 */
    var tagY = 1532;
    var tx = M;
    (d.tags || []).slice(0, 4).forEach(function (tag) {
      var tw = drawTag(ctx, tx, tagY, tag, accent);
      tx += tw + 10;
    });

    /* 联系 + CTA */
    var ctaText = d.cta || "私信主持报名";
    font(ctx, 700, 21, DISP);
    spacing(ctx, 1.4);
    var ctaW = measure(ctx, ctaText) + 92;
    drawButton(ctx, W - M - ctaW, 1600, ctaText, "#dd6638");
    font(ctx, 700, 12, SANS);
    spacing(ctx, 3);
    ctx.fillStyle = PAPER_38;
    ctx.textBaseline = "top";
    ctx.fillText("联系主持", M, 1592);

    var contactText = [d.dm, d.contact].filter(Boolean).join(" · ") || "—";
    var csize = 28;
    var maxContactW = W - M - ctaW - 40 - M;
    font(ctx, 900, csize, CN);
    spacing(ctx, 0.5);
    while (measure(ctx, contactText) > maxContactW && csize > 15) {
      csize -= 1;
      font(ctx, 900, csize, CN);
    }
    ctx.fillStyle = PAPER;
    ctx.fillText(contactText, M, 1614);

    /* 页脚 */
    ctx.strokeStyle = PAPER_12;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.moveTo(M, 1700);
    ctx.lineTo(W - M, 1700);
    ctx.stroke();
    ctx.setLineDash([]);

    font(ctx, 500, 14, SANS);
    spacing(ctx, 2.4);
    ctx.fillStyle = PAPER_38;
    ctx.fillText(d.footer || (d.brand || "不眠之桌") + " · The Table Never Sleeps", M, 1724);
    ctx.textAlign = "right";
    ctx.fillText("Issue " + (d.issue || "01"), W - M, 1724);
    ctx.textAlign = "left";
    drawBarcode(ctx, W - M - 150, 1746, 92, 22);

    drawGrain(ctx, W, H, 0.07);
  }

  /* ------------------------------------------------------------ 横版 16:9 */
  function renderLandscape(ctx, d, img) {
    var W = 1920;
    var H = 1080;
    var accent = ACCENTS[d.accent] || ACCENTS.orange;
    var st = statusOf(d);
    var M = 110;

    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, H);
    drawPhoto(ctx, img, 0, 0, W, H, accent, "landscape");

    drawPlate(ctx, M, 78, (d.brand || "不眠之桌") + " · 第 " + (d.issue || "01") + " 期", {
      bg: PAPER,
      fg: INK,
      size: 21,
      padX: 24,
      h: 50,
      rot: -2.2,
    });
    drawFlag(ctx, W - M, 88, st.text, st.bg, st.fg, 1.4);

    drawPill(ctx, M, 300, d.system || "TRPG", accent, (d.system || "T")[0].toUpperCase());
    drawKicker(ctx, M, 404, "Session " + (d.issue || "01") + " · 开团公告", "#dd6638");

    var title = fitTitle(ctx, d.title || "今晚开团", 1000, 246, 2);
    drawTitle(ctx, title.lines, M, 430, title.size, title.lh, d.highlight, accent);
    var afterTitle = 430 + title.lines.length * title.lh;

    var subH = drawSubtitle(ctx, d.subtitle, M, afterTitle + 8, 900, 2, 26, 40, PAPER_70);

    /* 背景叙述（横版给两行，不抢标题的位置） */
    drawPitch(ctx, d.pitch, M, afterTitle + 8 + subH + 12, 1000, 2, accent, 20, 30);

    drawTicket(
      ctx,
      M,
      854,
      1148,
      88,
      {
        accent: accent,
        widths: [0.86, 1.5, 0.54, 0.74],
        list: [
          ["时间", d.time],
          ["形式", d.place],
          ["席位", (Number(d.taken) || 0) + " / " + (Number(d.seats) || 5)],
          ["时长", d.duration],
        ],
      },
      4
    );

    var ctaW = drawButton(ctx, M, 956, d.cta || "私信主持报名", "#dd6638");

    var tx = M + ctaW + 34;
    (d.tags || []).slice(0, 3).forEach(function (tag) {
      var tw = drawTag(ctx, tx, 969, tag, accent);
      tx += tw + 10;
    });

    /* 联系方式：右下 */
    ctx.save();
    ctx.textAlign = "right";
    font(ctx, 700, 12, SANS);
    spacing(ctx, 3);
    ctx.fillStyle = PAPER_38;
    ctx.textBaseline = "top";
    ctx.fillText("联系主持", W - M, 956);
    font(ctx, 900, 26, CN);
    spacing(ctx, 0.5);
    ctx.fillStyle = PAPER;
    ctx.fillText([d.dm, d.contact].filter(Boolean).join(" · ") || "—", W - M, 976);
    ctx.restore();

    drawNumeral(ctx, String(d.issue || "01"), W - 70, 888, 300, 0.16);

    ctx.save();
    ctx.textAlign = "right";
    font(ctx, 500, 14, SANS);
    spacing(ctx, 2.4);
    ctx.fillStyle = PAPER_38;
    ctx.fillText(d.footer || (d.brand || "不眠之桌") + " · The Table Never Sleeps", W - M, 1040);
    ctx.restore();

    drawGrain(ctx, W, H, 0.07);
  }

  /* ------------------------------------------------------------ 出口 */
  function render(canvas, data, format, scale) {
    var size = SIZES[format] || SIZES.portrait;
    var s = scale || 2;
    canvas.width = Math.round(size.w * s);
    canvas.height = Math.round(size.h * s);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(s, s);
    ctx.textAlign = "left";
    var img = data._img || null;
    if (format === "landscape") renderLandscape(ctx, data, img);
    else renderPortrait(ctx, data, img);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return { width: size.w, height: size.h };
  }

  window.Poster = {
    render: render,
    SIZES: SIZES,
    ACCENTS: ACCENTS,
  };
})();

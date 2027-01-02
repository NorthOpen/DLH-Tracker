# -*- coding: utf-8 -*-
"""
把 src/ 下的模板 + 样式 + 脚本 + 字体 + 图片 打包成一个自包含 HTML。
所有资源以 base64 data URI 内联，双击打开即可离线使用（不依赖本地服务器）。
"""
import base64
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
OUT = os.path.join(ROOT, "index.html")
ART = os.path.join(ROOT, "art")
DESK = os.path.join(ART, "desk")
FONTS = os.path.join(ART, "fonts")

FONT_FILES = {
    "{{FONT_ORACLE_MEDIUM}}": "oracle-medium.woff2",
    "{{FONT_ORACLE_SEMI}}": "ValveOccult-SemiBold.woff2",
    "{{FONT_SGH_LIGHT}}": "sgh-light.woff2",
    "{{FONT_SGH_MEDIUM}}": "sgh-medium.woff2",
    "{{FONT_SGHR_REGULAR}}": "sghr-regular.woff2",
    "{{FONT_SGHR_MEDIUM}}": "sghr-medium.woff2",
    "{{PULP}}": "pulp-bold.woff2",
}

MIME = {".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}


web_assets = {}


def b64(path, mime):
    with open(path, "rb") as f:
        data = "data:%s;base64,%s" % (mime, base64.b64encode(f.read()).decode("ascii"))
    web_assets[data] = "./" + os.path.relpath(path, ROOT).replace(os.sep, "/")
    return data


def boost_alpha(path, gamma):
    """把偏淡的 PNG/WebP 的 alpha 提纯，并裁掉基本透明的尾部：
    1) 从底部往上找，平均 alpha 跌破 30 的行以上保留（素材 200 高，实际内容只到 139）
    2) alpha 做 a' = 1-(1-a)^gamma，形状不变、浓度上来
    """
    import io as _io
    from PIL import Image

    im = Image.open(path).convert("RGBA")
    w, h = im.size
    px = im.split()[3].load()
    rows = [sum(px[x, y] for x in range(w)) / w for y in range(h)]
    cut = next((y for y in range(h) if rows[y] < 30), h)
    if cut < h:
        im = im.crop((0, 0, w, max(32, cut)))

    r, g, b, a = im.split()
    lut = [int(round(255 * (1 - (1 - v / 255.0) ** gamma))) for v in range(256)]
    out = Image.merge("RGBA", (r, g, b, a.point(lut)))
    buf = _io.BytesIO()
    out.save(buf, "WEBP", quality=95, method=6)
    print("  活力页眉：裁到 %dx%d，alpha 提纯 gamma=%.1f" % (out.width, out.height, gamma))
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def read(p):
    with open(p, "r", encoding="utf-8") as f:
        return f.read()

def main():
    css = "\n".join(read(os.path.join(SRC, name)) for name in ("patrons.css", "app.css", "workshop.css", "card3d.css", "desk.css", "campaign.css", "range.css", "conditions.css", "roster.css", "host.css", "room.css", "desk-print.css", "dice.css"))
    guns = read(os.path.join(SRC, "firearms.js"))
    js = read(os.path.join(SRC, "app.js")).replace("/* FIREARMS */", guns + "\n" + read(os.path.join(SRC, "packs.js")))
    js = js.replace("/* CARD3D */", read(os.path.join(SRC, "card3d.js")).replace("export function ", "function "))
    tpl = read(os.path.join(SRC, "index.template.html"))
    def workshop_art(match):
        path = os.path.join(ART, match[1])
        ext = os.path.splitext(path)[1]
        return b64(path, "image/svg+xml" if ext == ".svg" else MIME[ext])
    css = re.sub(r"{{UI:([\w./-]+)}}", workshop_art, css)

    for ph, name in FONT_FILES.items():
        path = os.path.join(FONTS, name)
        if not os.path.exists(path):
            print("缺少字体:", path)
            sys.exit(1)
        css = css.replace(ph, b64(path, "font/woff2"))

    img_dir = os.path.join(ART, "cards")
    assets = {}
    for fn in sorted(os.listdir(img_dir)):
        ext = os.path.splitext(fn)[1].lower()
        if ext not in MIME:
            continue
        key = os.path.splitext(fn)[0]
        path = os.path.join(img_dir, fn)
        if key == "header_vitality":
            # 活力页眉素材比别人淡很多（平均不透明度只有 25%~38%），
            # 在 1424 宽的卡上会糊成一层薄雾，这里做一次 alpha 提纯
            assets[key] = boost_alpha(path, 2.8)
        else:
            assets[key] = b64(path, MIME[ext])

    icon_list = []
    icon_dir = os.path.join(ART, "icons")
    for m in json.loads(read(os.path.join(icon_dir, "manifest.json"))):
        key = "p_" + m["type"] + "_" + m["slug"]
        assets[key] = b64(os.path.join(icon_dir, m["file"]), "image/webp")
        icon_list.append({"k": key, "n": m["title"], "t": m["type"]})

    armory = os.path.join(ART, "armory")
    assets["cardback"] = b64(os.path.join(ART, "cardback.png"), "image/png")
    assets["weapon_panel_bg"] = b64(os.path.join(armory, "weapon_panel_bg.png"), "image/png")
    assets["damage_bullet_color"] = b64(os.path.join(img_dir, "damage_bullet_color.svg"), "image/svg+xml")

    assets["dlh_mark"] = b64(os.path.join(ART, "DLH-8.png"), "image/png")
    assets["dlh_word"] = b64(os.path.join(ART, "DLHword-8.png"), "image/png")

    domain_cards = json.loads(read(os.path.join(SRC, "dlh-cards.json")))
    for card in domain_cards:
        if card["mode"] != "dlh" or card["dlhTier"] not in range(1, 6) or card["iconSrc"] not in assets:
            raise ValueError("请检查异锁领域卡的类型、位阶与图标：" + card["title"])
    domain_json = json.dumps(domain_cards, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    credits = json.loads(read(os.path.join(armory, "credits.json")))
    for number in credits:
        assets["gun_photo_" + number] = b64(os.path.join(armory, number + ".webp"), "image/webp")
    tpl = tpl.replace("{{PHOTO_CREDITS}}", json.dumps(credits, ensure_ascii=False).replace("<", "\\u003c"))
    assets_json = json.dumps(assets, ensure_ascii=False, separators=(",", ":"))
    icon_json = json.dumps(icon_list, ensure_ascii=False, separators=(",", ":"))

    art = json.loads(read(os.path.join(DESK, "relations.json")))
    frames = os.path.join(DESK, "frames")
    art["frames"] = [read(os.path.join(frames, "%02d.svg" % i)) for i in range(1, 9)]
    art["background"] = b64(os.path.join(DESK, "background.jpg"), "image/jpeg")
    web_assets[art["background"]] = "./art/desk/background-web.webp"
    tpl = tpl.replace("{{ICON_LICENSE}}", read(os.path.join(DESK, "bootstrap-icons-LICENSE.txt")))
    stress_icon = os.path.join(ART, "sheet", "stress.svg")
    css = css.replace("{{DESK_STRESS}}", b64(stress_icon, "image/svg+xml"))
    desk_js = "\n".join(read(os.path.join(SRC, name)) for name in ("symbols.js", "sheet/cards.js", "table.js", "tilt.js", "boon.js", "links.js", "host-cards.js", "host-environment.js", "host.js", "roster.js",
        "room-peer.js", "room-state.js", "room.js", "room-panel.js", "range.js", "conditions.js",
        "roll.js", "dice3d.js", "dice.js", "desk.js"))
    html = tpl.replace("{{CSS}}", css).replace("{{ASSETS}}", assets_json) \
              .replace("{{ICONS}}", icon_json).replace("{{JS}}", js) \
              .replace("{{MARK}}", assets["dlh_mark"]).replace("{{WORD}}", assets["dlh_word"]) \
              .replace("{{ART}}", json.dumps(art)) \
              .replace("{{DESK_JS}}", desk_js).replace("{{DOMAIN_CARDS}}", domain_json)
    with open(OUT + ".tmp", "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    os.replace(OUT + ".tmp", OUT)

    # 同一份渲染代码。网页复用原图地址，单文件仍内嵌所有资源。
    online = re.sub(r"data:[\w.+/-]+;base64,[a-zA-Z0-9+/=]+",
                    lambda match: web_assets.get(match[0], match[0]), html)
    online = online.replace("font-display: block", "font-display: swap")
    target = os.path.join(ROOT, "online.html")
    with open(target + ".tmp", "w", encoding="utf-8", newline="\n") as f:
        f.write(online)
    os.replace(target + ".tmp", target)
    print("网页 %s  (%.2f MB)" % (target, os.path.getsize(target) / 1048576))

    print("图片 %d 张（含预设图标 %d），字体 %d 个" % (len(assets), len(icon_list), len(FONT_FILES)))
    print("输出 %s  (%.2f MB)" % (OUT, os.path.getsize(OUT) / 1048576))


if __name__ == "__main__":
    main()

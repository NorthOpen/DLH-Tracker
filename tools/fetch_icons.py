# -*- coding: utf-8 -*-
"""
从 deadlock.wiki 抓取三类装备（武器/灵识/生命）的全部物品图标，
统一转成 200x200 WebP（无损尺寸、仅重编码以减小体积），
写入 art/icons/<type>/<slug>.webp，并生成 art/icons/manifest.json。

用法： python tools/fetch_icons.py [--raw]
  --raw   同时保留原始 PNG 到 preview/icons_src/
"""
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "art", "icons")
RAW_DIR = os.path.join(ROOT, "preview", "icons_src")
MANIFEST = os.path.join(OUT_DIR, "manifest.json")

UA = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
    "Referer": "https://deadlock.wiki/",
}
API = "https://deadlock.wiki/api.php?"

CATS = [
    ("weapon", "Category:Weapon_Items"),
    ("spirit", "Category:Spirit_Items"),
    ("vitality", "Category:Vitality_Items"),
]


def api(params, retry=3):
    url = API + params
    for i in range(retry):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            if i == retry - 1:
                raise
            time.sleep(1.5 * (i + 1))


def category_members(cat):
    items, cont = [], None
    while True:
        q = "action=query&generator=categorymembers&gcmtitle=%s&gcmnamespace=0&gcmlimit=500" \
            "&prop=pageimages&piprop=name&format=json" % urllib.parse.quote(cat)
        if cont:
            q += "&gcmcontinue=" + urllib.parse.quote(cont)
        d = api(q)
        for p in d.get("query", {}).get("pages", {}).values():
            t = p.get("title", "")
            if "/" in t:          # 跳过 /zh-hans 等子页
                continue
            items.append((t, p.get("pageimage")))
        cont = d.get("continue", {}).get("gcmcontinue")
        if not cont:
            break
    return items


def guess_file(title):
    t = re.sub(r"\s*\((item|Item)\)\s*$", "", title).strip()
    return t.replace(" ", "_") + ".png"


def imageinfo(files):
    """批量查询文件信息，返回 {file: {url,width,height,size}}"""
    out = {}
    files = list(files)
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        q = ("action=query&prop=imageinfo&iiprop=url|size|mime&format=json&titles=" +
             urllib.parse.quote("|".join("File:" + f for f in chunk)))
        d = api(q)
        norm = {n["to"].replace(" ", "_"): n["from"].replace(" ", "_")
                for n in d.get("query", {}).get("normalized", [])}
        for p in d.get("query", {}).get("pages", {}).values():
            if "missing" in p:
                continue
            ii = (p.get("imageinfo") or [{}])[0]
            if not ii.get("url"):
                continue
            title = p["title"][5:].replace(" ", "_")
            key = norm.get(title, title)
            out[key] = {
                "url": ii["url"], "w": ii.get("width"), "h": ii.get("height"),
                "size": ii.get("size", 0),
            }
    return out


def slugify(s):
    s = re.sub(r"[^0-9A-Za-z]+", "_", s).strip("_")
    return s.lower()


def main():
    keep_raw = "--raw" in sys.argv
    os.makedirs(OUT_DIR, exist_ok=True)
    if keep_raw:
        os.makedirs(RAW_DIR, exist_ok=True)

    # 1. 收集三类条目与候选图标文件名
    plan = []       # (type, title, file)
    for typ, cat in CATS:
        members = category_members(cat)
        print("[%s] %d 条" % (typ, len(members)))
        for title, pi in members:
            plan.append((typ, title, pi or guess_file(title)))

    # 2. 批量校验文件是否存在（拿 url/尺寸）
    info = imageinfo({f for _, _, f in plan})
    print("解析到图标文件 %d 个" % len(info))

    manifest, miss = [], []
    for typ, title, f in sorted(plan, key=lambda x: (x[0], x[1].lower())):
        meta = info.get(f) or info.get(guess_file(title))
        if not meta:
            miss.append((typ, title, f))
            continue
        slug = slugify(title)
        dst_dir = os.path.join(OUT_DIR, typ)
        os.makedirs(dst_dir, exist_ok=True)
        dst = os.path.join(dst_dir, slug + ".webp")
        try:
            req = urllib.request.Request(meta["url"], headers=UA)
            raw = urllib.request.urlopen(req, timeout=60).read()
        except Exception as e:
            miss.append((typ, title, "%s (%s)" % (f, e)))
            continue
        if keep_raw:
            with open(os.path.join(RAW_DIR, "%s_%s" % (typ, f)), "wb") as fh:
                fh.write(raw)
        im = Image.open(io.BytesIO(raw)).convert("RGBA")
        im.save(dst, "WEBP", quality=92, method=6)
        manifest.append({
            "type": typ, "title": title, "slug": slug,
            "file": "%s/%s.webp" % (typ, slug),
            "w": im.width, "h": im.height,
            "src": meta["url"],
        })
        print("  %-6s %-26s %dx%d  %5.1fKB -> %5.1fKB" % (
            typ, title, im.width, im.height, meta["size"] / 1024,
            os.path.getsize(dst) / 1024))

    manifest.sort(key=lambda m: (["weapon", "spirit", "vitality"].index(m["type"]),
                                 m["title"].lower()))
    with open(MANIFEST, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)

    total = sum(os.path.getsize(os.path.join(OUT_DIR, m["file"])) for m in manifest)
    print("\n成功 %d / %d，WebP 合计 %.2f MB" % (len(manifest), len(plan), total / 1048576))
    if miss:
        print("失败 %d：" % len(miss))
        for m in miss:
            print("   ", m)


if __name__ == "__main__":
    main()

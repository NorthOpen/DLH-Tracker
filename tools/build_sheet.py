"""构建可从战役桌面打开的本地 DHSheet，保留 fork 的源文件。"""
import argparse
from bridge import inject_bridge
import equipment
import base64
import os
from pathlib import Path
import re
import shutil
import subprocess


ROOT = Path(__file__).resolve().parents[1]
SHEET = ROOT / "DeadLockHeart-CharacterSheet"
OUT = SHEET / "out"


def patch_file_router():
    # Firefox 的 file: 页面 origin 为 "null"，Next 初始化缓存时需要可解析的基址。
    seed = re.compile(
        r'new URL\(""\+([\w$]+)\.pathname\+\1\.search,\1\.origin\)'
        r'(?=;\(0,[\w$]+\.createSeededPrefetchCacheEntry\))'
    )
    matches = []
    for chunk in (OUT / "_next/static/chunks").glob("*.js"):
        js = chunk.read_text(encoding="utf-8")
        patched, count = seed.subn(r'new URL(""+\1.pathname+\1.search,\1.href)', js)
        if count:
            matches.append((chunk, patched, count))
    if len(matches) != 1 or matches[0][2] != 1:
        raise SystemExit("无法定位 Next 初始路由。请检查车卡器版本和 Firefox 本地启动兼容性。")
    chunk, patched, _ = matches[0]
    chunk.write_bytes(patched.encode("utf-8"))


def theme():
    css = (ROOT / "src/patrons.css").read_text(encoding="utf-8")
    css += "\n" + (ROOT / "src/sheet/theme.css").read_text(encoding="utf-8")
    css += "\n" + (ROOT / "src/card3d.css").read_text(encoding="utf-8")
    css += "\n" + (ROOT / "src/sheet/equipment.css").read_text(encoding="utf-8")
    # file:// 下字体和遮罩需要与样式同源。
    def inline(match):
        name, ext = match.groups()
        mime = {"woff2": "font/woff2", "png": "image/png", "svg": "image/svg+xml"}[ext]
        folder = ROOT / "art" / ("fonts" if ext == "woff2" else "sheet")
        data = (folder / (name + "." + ext)).read_bytes()
        return "url(data:" + mime + ";base64," + base64.b64encode(data).decode() + ")"
    css = re.sub(r"url\(([\w-]+)\.(woff2|png|svg)\)", inline, css)
    (OUT / "dlht.css").write_text(css, encoding="utf-8")
    shutil.copyfile(ROOT / "art/DLH-8.png", OUT / "dlht.png")
    for patron in ("hiddenking", "archmother"):
        scene = ROOT / "art/sheet" / (patron + "_scene.png")
        shutil.copyfile(scene, OUT / scene.name)


def build():
    next_cli = SHEET / "node_modules/next/dist/bin/next"
    if not next_cli.is_file():
        raise SystemExit("请按 docs/development.md 在 DeadLockHeart-CharacterSheet 内安装锁文件中的依赖。")
    env = dict(os.environ, LOCAL_BUILD="true", NEXT_TELEMETRY_DISABLED="1")
    # 仅在本地导出时加入桌面通信组件，保留 fork 自身的页面与构建流程。
    template = SHEET / "app/template.tsx"
    source = (ROOT / "src/sheet/template.tsx").read_bytes()
    with template.open("xb") as f:
        f.write(source)
    try:
        with inject_bridge(SHEET), equipment.inject(SHEET):
            subprocess.run(["node", next_cli, "build"], cwd=SHEET, env=env, check=True)
    finally:
        if template.read_bytes() == source:
            template.unlink()
    subprocess.run(["node", "scripts/cleanup-build-artifacts.js"], cwd=SHEET, check=True)
    patch_file_router()
    entry = OUT / "车卡器入口.html"
    (OUT / "index.html").replace(entry)
    for page in OUT.glob("*.html"):
        html = page.read_text(encoding="utf-8")
        # 静态页与 Next 的预加载数据中都引用了线上统计脚本。
        html = html.replace("https://cloud.umami.is/script.js", "data:text/javascript,")
        html = html.replace("</head>", '<link rel="icon" href="./dlht.png"><link rel="stylesheet" href="./dlht.css"></head>')
        page.write_text(html, encoding="utf-8")
    theme()
    print(entry)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--theme-only", action="store_true", help="仅更新现有离线版的嵌入样式")
    if parser.parse_args().theme_only:
        theme()
    else:
        build()

from pathlib import Path
from fontTools.ttLib import TTFont

base = Path(__file__).resolve().parents[1] / "assets" / "fonts"
for p in sorted(base.rglob("*")):
    fn = p.name
    if not fn.lower().endswith((".ttf", ".woff2", ".otf")):
        continue
    try:
        f = TTFont(p, lazy=True, fontNumber=0)
    except Exception as e:
        print(fn, "ERR", e)
        continue
    names = {}
    for rec in f["name"].names:
        if rec.nameID in (1, 2, 4, 6, 16, 17) and rec.platformID == 3:
            try:
                names[rec.nameID] = rec.toUnicode()
            except Exception:
                pass
    cmap = f.getBestCmap()
    cjk = sum(1 for c in cmap if 0x4E00 <= c <= 0x9FFF)
    print(f"{fn:32s} glyphs={f['maxp'].numGlyphs:6d} cmap={len(cmap):6d} cjk={cjk:6d} upem={f['head'].unitsPerEm}")
    print("   family=%r subfamily=%r full=%r ps=%r" % (names.get(1), names.get(2), names.get(4), names.get(6)))
    if 16 in names:
        print("   typo family=%r" % names.get(16))
    try:
        print("   woff2?", hasattr(f, 'flavor') and f.flavor)
    except Exception:
        pass

try:
    import brotli
    print("brotli: OK", brotli.__version__ if hasattr(brotli, "__version__") else "")
except Exception as e:
    print("brotli: MISSING", e)

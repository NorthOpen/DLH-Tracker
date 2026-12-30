import os, sys
from fontTools.ttLib import TTFont

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_dir = os.path.join(root, "assets", "fonts")
src_dir = os.path.join(out_dir, "source")
os.makedirs(out_dir, exist_ok=True)

targets = [
    ("SGH-Light.ttf", "sgh-light.woff2"),
    ("SGH-Medium.ttf", "sgh-medium.woff2"),
    ("SGHr-Regular.ttf", "sghr-regular.woff2"),
    ("SGHr-Medium.ttf", "sghr-medium.woff2"),
]
total = 0
for src, dst in targets:
    p = os.path.join(src_dir, src)
    if not os.path.exists(p):
        print("missing", src)
        continue
    f = TTFont(p)
    f.flavor = "woff2"
    out = os.path.join(out_dir, dst)
    f.save(out)
    a = os.path.getsize(p)
    b = os.path.getsize(out)
    total += b
    print(f"{src:22s} {a/1048576:6.2f}MB -> {dst:22s} {b/1048576:6.2f}MB  ({100*b/a:.0f}%)")
print("TOTAL woff2: %.2f MB  (base64 ~%.2f MB)" % (total / 1048576, total * 4 / 3 / 1048576))

for src in ("oracle-medium.woff2", "ValveOccult-SemiBold.woff2"):
    p = os.path.join(out_dir, src)
    print(src, os.path.getsize(p))

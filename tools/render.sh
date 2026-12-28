#!/bin/bash
# 用无头 Edge 把三张示例卡渲染成 1500x2100 PNG（调试/出图用）
set -e
cd "$(dirname "$0")/.."
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
URL="file:///D:/For%20AI%20Agent/DLcards/DL%E5%8D%A1%E7%89%87%E5%88%B6%E4%BD%9C%E5%99%A8.html"
mkdir -p preview/debug
for s in weapon spirit vitality; do
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size=1500,2100 --virtual-time-budget=20000 \
    --user-data-dir="$TEMP/edge-dlcard" \
    --screenshot="D:\\For AI Agent\\DLcards\\preview\\debug\\r-$s.png" \
    "$URL?card=1&sample=$s&t=$(date +%s%N)" >/dev/null 2>&1 || true
  echo "rendered $s"
done
python - <<'EOF'
from PIL import Image
for s in ("weapon", "spirit", "vitality"):
    im = Image.open(f"preview/debug/r-{s}.png")
    print(s, im.size)
EOF

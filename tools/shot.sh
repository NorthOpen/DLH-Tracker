#!/bin/bash
# 用无头 Edge 截图：编辑界面 + 三张示例卡（调试用）
set -e
cd "$(dirname "$0")/.."
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
URL="file:///D:/For%20AI%20Agent/DLcards/DL%E5%8D%A1%E7%89%87%E5%88%B6%E4%BD%9C%E5%99%A8.html"
OUT="preview/debug"
mkdir -p "$OUT"
WINOUT="D:/For AI Agent/DLcards/preview/debug"

shot() {
  local name="$1" w="$2" h="$3" q="$4"
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size="${w},${h}" --virtual-time-budget=25000 \
    --user-data-dir="$TEMP/edge-shot-$name-$$" \
    --screenshot="${WINOUT}/${name}.png" \
    "${URL}?${q}&t=$(date +%s%N)" >/dev/null 2>&1 || true
  echo "shot $name"
}

shot ui 1280 1500 "icons=1"
shot card-weapon 1500 2100 "card=1&sample=weapon"
shot card-spirit 1500 2100 "card=1&sample=spirit"
shot card-vitality 1500 2100 "card=1&sample=vitality"

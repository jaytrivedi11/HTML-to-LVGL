#!/usr/bin/env bash
# Build LVGL 9.2 once (32-bit color) and render each generated v9 example
# to tests/out/<example>_v9/lvgl.ppm, so it can be compared with the browser preview.
set -euo pipefail
cd "$(dirname "$0")/.."
L=.lvgl/v9.2; B=.lvgl/build9
[ -d $L ] || { echo "run tests/compile_check.sh first"; exit 1; }
mkdir -p $B/conf
sed -E 's/#define LV_COLOR_DEPTH +16/#define LV_COLOR_DEPTH 32/' .lvgl/conf9.2/lv_conf.h > $B/conf/lv_conf.h
if [ ! -f $B/liblvgl.a ]; then
  find $L/src -name '*.c' | while read -r s; do
    echo "$s $B/$(echo "$s" | md5sum | cut -c1-12).o"
  done | xargs -P "$(nproc)" -n 2 sh -c 'gcc -O1 -w -c -DLV_CONF_INCLUDE_SIMPLE -I '"$B/conf"' -I '"$L"' "$0" -o "$1"'
  ar rcs $B/liblvgl.a $B/*.o
fi
declare -A SIZE=([smart_home]="480 320" [thermostat]="320 240" [settings_list]="320 240")
for d in out/*_v9; do
  name=$(basename "$d" _v9)
  gcc -O1 -w -DLV_CONF_INCLUDE_SIMPLE -I $B/conf -I $L -I "$d" render/main.c "$d/ui.c" "$d/ui_events.c" $B/liblvgl.a -lm -o $B/render
  $B/render ${SIZE[$name]} "$d/lvgl.ppm"
  echo "rendered $d/lvgl.ppm"
done

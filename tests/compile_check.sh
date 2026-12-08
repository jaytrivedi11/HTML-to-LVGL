#!/usr/bin/env bash
# Compile every generated file in tests/out/ against real LVGL headers.
# Clones LVGL release/v8.3 and release/v9.2 into tests/.lvgl/ on first run.
# Fails on any compiler error or warning.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .lvgl
for V in 8.3 9.2; do
  [ -d .lvgl/v$V ] || git clone -q --depth 1 -b release/v$V https://github.com/lvgl/lvgl.git .lvgl/v$V
  mkdir -p .lvgl/conf$V
  # enable the config and every built-in Montserrat size
  sed -e 's/^#if 0 .*Set .* to "1" to enable content.*/#if 1/' .lvgl/v$V/lv_conf_template.h \
    | sed -E 's/#define LV_FONT_MONTSERRAT_([0-9]+) +0/#define LV_FONT_MONTSERRAT_\1 1/' > .lvgl/conf$V/lv_conf.h
done
fail=0
for d in out/*_v*; do
  case "$d" in *_v9) V=9.2;; *_v8) V=8.3;; esac
  for f in ui.c ui_events.c; do
    if gcc -std=c99 -Wall -Wextra -Wno-unused-parameter -Werror -fsyntax-only \
         -DLV_CONF_INCLUDE_SIMPLE -I .lvgl/conf$V -I .lvgl/v$V -I "$d" "$d/$f"; then
      echo "ok    $d/$f  (LVGL $V)"
    else
      echo "FAIL  $d/$f  (LVGL $V)"; fail=1
    fi
  done
done
exit $fail

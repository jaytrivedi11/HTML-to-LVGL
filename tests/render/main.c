/*
 * Headless renderer: runs generated ui_init() on a real LVGL 9 display
 * with a memory framebuffer and writes the result as a PPM image.
 *   ./render <width> <height> <out.ppm>
 */
#include "lvgl.h"
#include "ui.h"
#include <stdio.h>
#include <stdlib.h>

static uint32_t fake_ms;
static uint32_t tick_cb(void) { return fake_ms += 10; }
static void flush_cb(lv_display_t * d, const lv_area_t * a, uint8_t * px)
{
    LV_UNUSED(a); LV_UNUSED(px);
    lv_display_flush_ready(d);
}

int main(int argc, char ** argv)
{
    if(argc < 4) { fprintf(stderr, "usage: %s W H out.ppm\n", argv[0]); return 1; }
    uint32_t w = (uint32_t)atoi(argv[1]), h = (uint32_t)atoi(argv[2]);
    lv_init();
    lv_tick_set_cb(tick_cb);
    lv_display_t * disp = lv_display_create(w, h);
    uint8_t * fb = malloc(w * h * 4);
    lv_display_set_buffers(disp, fb, NULL, w * h * 4, LV_DISPLAY_RENDER_MODE_DIRECT);
    lv_display_set_flush_cb(disp, flush_cb);

    ui_init();
    for(int i = 0; i < 100; i++) lv_timer_handler();   /* let state transitions settle */
    lv_refr_now(disp);

    FILE * f = fopen(argv[3], "wb");
    fprintf(f, "P6 %u %u 255\n", w, h);
    for(uint32_t i = 0; i < w * h; i++) { fputc(fb[i*4+2], f); fputc(fb[i*4+1], f); fputc(fb[i*4], f); }
    fclose(f);
    return 0;
}

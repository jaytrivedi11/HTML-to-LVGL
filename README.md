# HTML to LVGL

**Design embedded touch-screen UIs in HTML and CSS, and get ready-to-compile [LVGL](https://lvgl.io) C code.**

Most ESP32 touch-display projects build their UI with LVGL, but there is no general way to go from the web tools everyone already knows to LVGL code. HTML to LVGL fills that gap. You write a screen in plain HTML and CSS, see it live at the display's exact resolution, and copy out `ui.c`, `ui.h` and `ui_events.c` for **LVGL 8.3 or 9.x**.

![The HTML to LVGL editor](docs/images/editor.png)

- Visual designer: drag widgets from a palette, move and resize them, edit properties. Every change is written back to your HTML.
- VS Code style editor: syntax colours, line numbers, auto-closing tags and suggestions for HTML, CSS and LVGL attributes.
- Tabs: the built-in examples plus your own designs (**+ New**), saved in your browser.
- Round displays (GC9A01 and similar) with a circular preview and a warning for widgets that get cut off.
- Row, Column and Stack layout containers: drop widgets in and rows and columns arrange them for you.
- Runs entirely in the browser. No install, no build step, no account.
- Pixel-exact: any CSS layout (grid, flex, margins, absolute positioning) is measured and placed in LVGL.
- The preview uses Montserrat Medium, the font LVGL ships with, so text sizes and wrapping match the panel.
- Real widgets, not just boxes: buttons, labels, switches, sliders, bars, checkboxes, dropdowns, rollers, text areas, arcs, spinners, LEDs, images and built-in symbols.
- Tested: generated code compiles against the real LVGL 8.3 and 9.2 sources with `-Wall -Wextra -Werror`.

---

## Contents

- [Quick start](#quick-start)
- [Using the editor](#using-the-editor)
- [Drag and drop designer](#drag-and-drop-designer)
- [Adding the code to your firmware](#adding-the-code-to-your-firmware)
- [HTML → LVGL mapping](#html--lvgl-mapping)
- [Special attributes](#special-attributes)
- [How it works](#how-it-works)
- [How close is the result?](#how-close-is-the-result)
- [Testing](#testing)
- [Limitations](#limitations)
- [Project structure](#project-structure)
- [Roadmap](#roadmap)
- [License](#license)

---

## Quick start

```bash
git clone https://github.com/jaytrivedi11/HTML-to-LVGL.git
cd HTML-to-LVGL/src
python3 -m http.server 8080      # or any static file server
```

Open <http://localhost:8080> in Chrome, Edge or another Chromium-based browser. Opening `src/index.html` straight from disk also works.

The menu bar has a tab for each example (Smart home, Thermostat, Settings list, Round dial). Edit them freely; **↺** restores the original. **+ New** adds your own design, which you can rename (double-click) or delete.

## Using the editor

The window has three panels, with a toolbar on top and a status bar at the bottom.

| Area | What it does |
|---|---|
| **Toolbar** | Screen preset or custom width × height, LVGL version (9.x / 8.3), layout mode, enabled font sizes, function prefix. |
| **Source** | `index.html` and `style.css` tabs with syntax colours and suggestions. Ctrl+Space opens suggestions, Ctrl/Cmd+/ toggles comments. Type a widget name such as `slider` on an empty line to insert it. Your work is saved in the browser automatically. |
| **Preview** | Your screen at the exact display resolution, with the widget palette above and the properties panel below. *Widget outlines* shows which LVGL widget each element becomes. |
| **Output** | `ui.c`, `ui.h`, `ui_events.c`, and a **Reference** tab with the full mapping table. **Copy** copies the open file. Conversion notes (anything skipped or approximated) appear below the code. |
| **Status bar** | Widget, event and font counts, target version, resolution and zoom. |

### Step by step

1. **Choose your display.** Pick a preset (240×240, 320×240 "CYD", 480×320, 800×480 RGB panels…) or type the size.
2. **Choose your LVGL version.** The API differences are handled for you: `lv_btn_create` → `lv_button_create`, `lv_scr_act` → `lv_screen_active`, `lv_img_*` → `lv_image_*`, `shadow_ofs_*` → `shadow_offset_*`, spinner arguments, event targets, and so on.
3. **Match your fonts.** Enter the Montserrat sizes enabled in your `lv_conf.h`. Every CSS `font-size` snaps to the nearest one, and the header of `ui.c` lists exactly which `LV_FONT_MONTSERRAT_xx` defines to turn on.
4. **Write HTML and CSS.** Use ids for anything your firmware must update later, and `onclick` / `onchange` for events.
5. **Arrange visually** if you like, using the [designer](#drag-and-drop-designer).
6. **Check the preview.** Turn on *Widget outlines* to see every widget and its type.
7. **Read the notes** under the code. They list anything that could not be carried over exactly.
8. **Copy the three files** into your project.

![Thermostat example with the generated event stubs](docs/images/thermostat-events.png)

## Drag and drop designer

With **Design mode** on (the default), the preview is an editable canvas.

| Action | How |
|---|---|
| Add a widget | Drag it from the palette onto the screen (or focus a palette button and press Enter). |
| Select | Click a widget. |
| Move | Drag it. Arrow keys nudge by 1 px, Shift + arrows by 10 px. |
| Resize | Drag one of the eight handles. |
| Edit | Use the properties panel: `id`, text, position, size, colours, radius, font size, value, checked state, event function name. |
| Duplicate / delete | Ctrl/Cmd + D, Delete, or the panel buttons. |
| Undo / redo | Ctrl/Cmd + Z, Ctrl/Cmd + Y (while the canvas is focused). |
| Snap | *Snap 5px* rounds drag and resize to a 5 px grid. |

The HTML stays the single source of truth: the designer writes inline styles into it, so you can switch between dragging and typing at any time. Dragging a widget out of its container moves it into the element underneath, because LVGL clips children to their parent.

In **CSS flex → LVGL flex** layout mode, dragging an item inside a flex container reorders it instead of positioning it freely.

Turn **Design mode** off to click and interact with the preview.

### Layout modes

| Mode | When to use it | Output |
|---|---|---|
| **Absolute** (default) | Static screens where you want a pixel-exact match. Any CSS layout works. | Every widget gets `lv_obj_set_pos` + `lv_obj_set_size`. |
| **CSS flex → LVGL flex** | Lists and toolbars that should reflow when text or content changes at runtime. | `display:flex` containers become `lv_obj_set_flex_flow` / `lv_obj_set_flex_align` with `pad_row` / `pad_column` from `gap`, and `flex-grow` becomes `lv_obj_set_flex_grow`. Absolutely positioned children get `LV_OBJ_FLAG_IGNORE_LAYOUT`. |

## Adding the code to your firmware

### 1. Enable the fonts

The top of `ui.c` tells you which fonts the screen uses:

```c
/*
 * Fonts used: enable these in lv_conf.h
 *   #define LV_FONT_MONTSERRAT_12 1
 *   #define LV_FONT_MONTSERRAT_16 1
 *   #define LV_FONT_MONTSERRAT_24 1
 */
```

With ESP-IDF's LVGL component you can set these in `idf.py menuconfig` instead (*LVGL configuration → Font usage*).

### 2. Add the files

**ESP-IDF**: put the files in `main/` (or a `ui` component) and list them:

```cmake
idf_component_register(SRCS "main.c" "ui.c" "ui_events.c"
                       INCLUDE_DIRS "."
                       REQUIRES lvgl)
```

**Arduino / PlatformIO**: drop `ui.c`, `ui.h` and `ui_events.c` next to your sketch or in `src/`.

### 3. Call `ui_init()`

Call it once after LVGL and your display and touch drivers are set up:

```c
#include "ui.h"

void app_main(void)          /* or setup() on Arduino */
{
    lv_init();
    /* ... create display, flush callback, touch input ... */
    ui_init();

    while (1) {
        lv_timer_handler();
        vTaskDelay(pdMS_TO_TICKS(5));
    }
}
```

### 4. Fill in the events and update widgets

Every element with `id="..."` becomes a global in `ui.h`:

```html
<p class="big" id="temp_label">22°</p>
<input type="range" id="fan" min="0" max="100" value="60" onchange="on_fan_change">
```

```c
/* ui.h */
extern lv_obj_t * ui_temp_label;
extern lv_obj_t * ui_fan;
void on_fan_change(lv_event_t * e);
```

`ui_events.c` holds a stub for each handler. Fill it in and keep the file when you regenerate the others:

```c
void on_fan_change(lv_event_t * e)
{
    lv_obj_t * obj = lv_event_get_target_obj(e);
    int32_t speed = lv_slider_get_value(obj);
    fan_set_speed(speed);                                   /* your code */
    lv_label_set_text_fmt(ui_temp_label, "%d%%", (int)speed);
}
```

> Set **Prefix** in the toolbar (for example `home`) and the code switches to `home.h`, `home_init()` and the `HOME_H` header guard. Save the files as `home.c`, `home.h` and `home_events.c` to keep several screens in one project.

## HTML → LVGL mapping

| HTML | LVGL widget | What carries over |
|---|---|---|
| `div`, `section`, `header`, `nav`, … | `lv_obj` (theme styles removed) | Background colour and opacity, linear gradients, border (width, colour, sides), radius, padding, box-shadow, outline, opacity, `overflow:hidden` → clip corners |
| `p`, `h1`–`h6`, `span`, any element with only text | `lv_label` | Text colour, font size → nearest Montserrat, `text-align`, `letter-spacing`, underline / line-through, `text-transform`. Box styles too, so badges and pills work. |
| `button`, `input type=button/submit` | `lv_button` + child `lv_label` | Colours, radius, border, shadow and padding override the theme. Buttons with nested markup keep their children. |
| `input type=checkbox`, or a `<label>` wrapping one | `lv_checkbox` | Label text, checked state, `accent-color` |
| `input type=checkbox role="switch"` | `lv_switch` | Checked state, `--on` / `--off` colours |
| `input type=range` | `lv_slider` | `min`, `max`, `value`, track height, `--on` / `--off` |
| `progress` | `lv_bar` | `max`, `value` (fractions scale to 0–100), `--on` / `--off`, radius |
| `select` | `lv_dropdown` | Options, selected index, box styles |
| `select size="4"` | `lv_roller` | Options, selected index, visible rows |
| `input type=text/password/number`, `textarea` | `lv_textarea` | Placeholder, value, one-line mode, password mode |
| `img src="logo.png"` | `lv_image` | Position, size, radius. References an image descriptor called `img_logo`. |
| `data-lv="arc"` | `lv_arc` | `data-min`, `data-max`, `data-value`, `data-start` / `data-end`, `data-rotation`, `data-knob="false"`, `--w` arc width, `--on` / `--off` |
| `data-lv="spinner"` | `lv_spinner` | `data-time`, `data-arc`, colours |
| `data-lv="led"` | `lv_led` | Colour, `data-state="off"` |
| `data-symbol="WIFI"` | `lv_label` with `LV_SYMBOL_WIFI` | Any built-in symbol: `WIFI`, `BLUETOOTH`, `HOME`, `SETTINGS`, `POWER`, `BATTERY_FULL`, `LEFT`, `PLUS`, `BELL`, `TRASH`, … |
| `onclick` / `onchange` / `oninput` / `data-onpress` / `data-onlongpress` / `data-onrelease` | `lv_obj_add_event_cb` | `LV_EVENT_CLICKED` / `VALUE_CHANGED` / `PRESSED` / `LONG_PRESSED` / `RELEASED`, plus a stub in `ui_events.c` |
| `id="temp"` | global `lv_obj_t * ui_temp` | Declared `extern` in `ui.h` |

![Reference tab](docs/images/reference.png)

## Special attributes

| Attribute / property | Purpose |
|---|---|
| `data-lv="<widget>"` | Force a widget type: `obj`, `label`, `button`, `switch`, `slider`, `bar`, `checkbox`, `dropdown`, `roller`, `textarea`, `image`, `arc`, `spinner`, `led`. |
| `data-lv="none"` | Preview-only: the element is not converted. |
| `data-symbol="NAME"` | Insert an LVGL built-in symbol. The preview draws it with the same Font Awesome glyph LVGL uses. |
| `data-options="A\|B\|C"` | Options for a roller or dropdown made from a non-`select` element. |
| `--on` / `--off` (CSS custom properties) | Indicator and track colours for switches, sliders, bars, arcs, spinners and LEDs. The preview uses them too, so it matches. |
| `--w` | Arc width for `data-lv="arc"`. |

## How it works

```mermaid
flowchart LR
  A[HTML + CSS] --> B[Preview iframe<br/>exact W×H, Montserrat,<br/>LVGL-like control styles]
  B --> C[Measure<br/>getBoundingClientRect<br/>getComputedStyle]
  C --> D[Classify<br/>element → LVGL widget]
  D --> E[Map styles<br/>colour, border, radius,<br/>shadow, gradient, font, flex]
  E --> F[Emit C<br/>ui.c · ui.h · ui_events.c]
```

1. **Render.** Your HTML and CSS load into an iframe sized to the display. A small preview stylesheet (`src/js/preview-css.js`) applies LVGL-like defaults before your CSS: Montserrat Medium 14 px, `box-sizing: border-box`, and switch, slider, progress, arc and LED styles that read the same `--on` / `--off` variables the converter reads. This makes what you see as close as possible to what LVGL will draw.
2. **Measure.** Once web fonts have loaded, the converter (`src/js/converter.js`) walks the rendered DOM. It reads each element's final box with `getBoundingClientRect()` and its resolved styles with `getComputedStyle()`. Because it works on the *laid-out* page rather than parsing CSS, every CSS feature that affects layout (grid, flex, margins, percentages, `calc()`, media queries) is supported automatically.
3. **Classify.** Each element becomes one widget: form controls map to their LVGL counterparts, elements with only text become labels, everything else becomes a container. Loose text inside a container becomes its own label, positioned from a DOM `Range`.
4. **Position.** LVGL positions children relative to the parent's content area. In **v9** that is inside the border and padding, which is exactly CSS's content box. In **v8** borders are not included, so the converter offsets differently for each version. Single-line labels are placed at the text's own box and sized `LV_SIZE_CONTENT`, so vertical centring in CSS (line-height or flex) stays centred in LVGL.
5. **Style.** Computed colours become `lv_color_hex()` plus opacity. Two-stop linear gradients become `bg_grad_*` with the right direction. Border sides become `LV_BORDER_SIDE_*`. Shadows become `shadow_width` / offset / spread. A radius of half the box becomes `LV_RADIUS_CIRCLE`. Plain containers call `lv_obj_remove_style_all()` so the theme can't add padding or borders, while themed widgets (buttons, dropdowns, text areas) get explicit overrides for background, border, radius and shadow.
6. **Emit.** The C is generated for the chosen version with stable variable names: `ui_<id>` globals for elements with ids, `btn_1`, `lbl_3`, … locals otherwise. Fonts, image descriptors and event prototypes are collected into the file headers.

Anything that cannot be represented is reported in the notes panel rather than silently dropped.

## How close is the result?

Each pair below shows the browser preview on the left and the real **LVGL 9.2** render of the generated code on the right, produced by `tests/render/render.sh`:

**Smart home dashboard (480 × 320, absolute layout)**

![Smart home: preview vs LVGL](docs/images/compare-smart_home.png)

**Thermostat (320 × 240, arc, symbols, LED)**

![Thermostat: preview vs LVGL](docs/images/compare-thermostat.png)

**Settings list (320 × 240, flex layout)**

![Settings: preview vs LVGL](docs/images/compare-settings_list.png)

Small differences you will see: LVGL draws slider knobs larger than the preview, and LVGL's arc has a knob that you can remove with `data-knob="false"`.

## Testing

The `tests/` folder checks the whole pipeline against real LVGL sources:

```bash
pip install playwright && python3 -m playwright install chromium

python3 tests/export_examples.py   # convert every example for v8.3 and v9.x → tests/out/
tests/compile_check.sh             # clone LVGL 8.3 + 9.2, compile all output with -Wall -Wextra -Werror
tests/render/render.sh             # build LVGL 9.2 and render each example to tests/out/*/lvgl.ppm
```

`compile_check.sh` turns on every Montserrat size in a copy of `lv_conf_template.h`, then syntax-checks `ui.c` and `ui_events.c` for each example and version. `render.sh` links the generated code against LVGL with a memory framebuffer and writes the screen to an image, which is how the comparison images above were made.

## Limitations

- **Scrolling** works on any container with `overflow: auto` or `scroll` (give it a fixed height, and `flex-shrink: 0` on flex children). `scrollbar-color` sets the thumb colour and `scrollbar-width: none` hides it. The screen itself does not scroll, so wrap long content in a container.
- **Bold and other weights.** LVGL's built-in Montserrat comes in one weight. Bold text converts at normal weight; generate a custom font with the [LVGL font converter](https://lvgl.io/tools/fontconverter) and swap it in.
- **Images** are referenced, not converted. Convert each file with the [LVGL image converter](https://lvgl.io/tools/imageconverter) to the array name shown in `ui.c`. In the preview, relative image paths have nothing to resolve against, so use an absolute URL there or rely on the image's box for placement.
- **Not converted:** CSS transforms, animations and transitions, background images, radial and conic gradients, text shadows, inset shadows, gradients with more than two stops (first and last colours are used), and `:hover` / `:active` / `:focus` styles.
- **Flex mode** ignores margins on flex items. Use `gap` instead, or use absolute mode.
- The preview targets **Chromium-based browsers** (the slider and progress styling uses `-webkit-` pseudo-elements).

## Project structure

```
HTML-to-LVGL/
├── src/
│   ├── index.html          editor markup (menu, toolbar, panels, status bar)
│   ├── css/app.css         editor styles
│   └── js/
│       ├── symbols.js      LVGL symbol names → Font Awesome code points
│       ├── preview-css.js  LVGL-like defaults injected into the preview
│       ├── converter.js    DOM → LVGL C generator (v8.3 / v9.x)
│       ├── highlight.js    C syntax highlighting for the output panel
│       ├── examples.js     built-in example screens
│       ├── editor.js       syntax colours and suggestions (CodeMirror 5, from cdnjs)
│       ├── designs.js      design tabs and saving
│       ├── designer.js     drag and drop, selection and properties panel
│       └── app.js          wires the editor, preview and output together
├── tests/
│   ├── export_examples.py  headless export of every example
│   ├── compile_check.sh    compile output against LVGL 8.3 and 9.2
│   └── render/             headless LVGL renderer (main.c, render.sh)
└── docs/images/            screenshots used in this README
```

The converter has no dependencies (the source editor loads CodeMirror from cdnjs). `H2L.convert(document, options)` takes any rendered document and returns `{ c, h, e, warns, marks }`, so it can be reused in other tools such as a CLI or a VS Code extension.

## Roadmap

- Pressed, checked and focused states from `:active` / `:checked` / `:focus` rules
- Multiple screens with `lv_screen_load` navigation
- Image conversion in the browser (PNG → LVGL C array)
- Custom font support with automatic `lv_font_conv` commands
- Styles shared through `lv_style_t` instead of per-object local styles
- Command-line converter for CI

## License

[MIT](LICENSE) © 2026 Jay Trivedi

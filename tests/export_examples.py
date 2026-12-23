#!/usr/bin/env python3
"""Load the editor headless, convert every built-in example for LVGL 8.3 and 9.x,
and write the generated ui.c / ui.h / ui_events.c to tests/out/<example>_v<ver>/.

Usage:  python3 tests/export_examples.py [--chrome /path/to/chrome]
Needs:  pip install playwright
"""
import argparse, json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "tests" / "out"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chrome", help="Chrome/Chromium executable (default: Playwright's bundled browser)")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chrome) if args.chrome else p.chromium.launch()
        page = browser.new_page(viewport={"width": 1500, "height": 1000})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto((ROOT / "src" / "index.html").as_uri())
        page.wait_for_function("window.__lvgl")
        names = page.evaluate("H2L.EXAMPLES.map(e => e.name)")
        for i, name in enumerate(names):
            slug = name.lower().replace(" ", "_")
            for ver in ("9", "8"):
                page.click(f"[data-ex='{i}']")
                page.select_option("#ver", ver)
                page.wait_for_timeout(600)
                page.evaluate("window.__lvgl = null; H2L.app.build()")
                page.wait_for_function("window.__lvgl")
                page.wait_for_timeout(800)  # let any newer render finish
                res = page.evaluate("window.__lvgl")
                d = OUT / f"{slug}_v{ver}"
                d.mkdir(exist_ok=True)
                (d / "ui.c").write_text(res["c"])
                (d / "ui.h").write_text(res["h"])
                (d / "ui_events.c").write_text(res["e"])
                print(f"{slug:16} v{ver}  {res['count']:3} widgets  fonts {res['fonts']}  notes {len(res['warns'])}")
        browser.close()
    if errors:
        print("page errors:", *errors, sep="\n  ")
        sys.exit(1)

if __name__ == "__main__":
    main()

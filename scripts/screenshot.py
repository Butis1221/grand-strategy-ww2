#!/usr/bin/env python3
"""
Visual check: start a game and save screenshots of the map at a few places.

  npm run build && npx vite preview --port 4173 &
  python3 scripts/screenshot.py [nation] [out_dir]

Needs `pip install playwright` and a Chromium (`playwright install chromium`, or set CHROME=/path/to/chrome).
Waits until every painted texture requested so far has loaded before taking shots.
"""
import os
import sys
from playwright.sync_api import sync_playwright

NATION = sys.argv[1] if len(sys.argv) > 1 else 'GER'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'shots'
SHOTS = [('poland', 'breslau', 1.5), ('france', 'paris', 1.3), ('berlin_far', 'berlin', 0.7), ('baltic', 'koenigsberg', 1.6), ('moscow', 'moskva', 1.4)]
os.makedirs(OUT, exist_ok=True)
with sync_playwright() as pw:
    kw = {'args': ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']}
    if os.environ.get('CHROME'):
        kw['executable_path'] = os.environ['CHROME']
    b = pw.chromium.launch(**kw)
    pg = b.new_page(viewport={'width': 1440, 'height': 860})
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:4173/')
    pg.wait_for_timeout(1500)
    pg.evaluate("localStorage.setItem('gsww2.settings', JSON.stringify({tutorial:false, speed:3, lang:'vi', music:0, sfx:0}))")
    pg.reload()
    pg.wait_for_timeout(1500)
    pg.evaluate(f"gs.getState().startGame('{NATION}', 2)")
    pg.evaluate("gs.setState({events: []})")
    for _ in range(60):
        pg.wait_for_timeout(2000)
        a = pg.evaluate("(() => { const a = gs.getState().view.art; return [a.imgs.size, a.loading.size]; })()")
        if a[0] >= a[1]:
            break
    for name, prov, z in SHOTS:
        pg.evaluate(f"gs.getState().view.centerOn('{prov}', {z}, true)")
        pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{OUT}/{name}.png')
    print('saved to', OUT, '| page errors:', errors or 'none')
    b.close()

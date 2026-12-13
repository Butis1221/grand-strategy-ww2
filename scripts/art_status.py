#!/usr/bin/env python3
"""Print which art-pack files (docs/art/checklist.json) are still missing from public/art/manifest.json.

  python3 scripts/art_status.py            # summary by group and priority
  python3 scripts/art_status.py --list 1   # list every missing priority-1 file
"""
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
rows = json.loads((ROOT / 'docs/art/checklist.json').read_text())
man_path = ROOT / 'public/art/manifest.json'
man = json.loads(man_path.read_text()) if man_path.exists() else {}
have = {f'{g}/{i}' for g, ids in man.items() for i in ids}
missing = [r for r in rows if r['file'].rsplit('.', 1)[0] not in have]
done = len(rows) - len(missing)
print(f'{done}/{len(rows)} delivered, {len(missing)} missing')
c = Counter((r['group'], r['priority']) for r in missing)
for (g, p), n in sorted(c.items(), key=lambda x: (x[0][1], x[0][0])):
    print(f'  P{p} {g:14s} {n}')
if '--list' in sys.argv:
    p = int(sys.argv[sys.argv.index('--list') + 1])
    for r in missing:
        if r['priority'] == p:
            print(r['file'], '-', r['subject'])

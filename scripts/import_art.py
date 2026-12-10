#!/usr/bin/env python3
"""
Import an art pack zip (see docs/art/ART_BRIEF.md) into public/art/.

  python3 -I scripts/import_art.py path/to/art-pack-XX.zip [more.zip ...]

- Accepts only files listed in docs/art/checklist.json (anything else is reported and skipped).
- Validates canvas sizes, converts to WebP at game resolution, adds a thin dark outline to sprites
  so they read on the map, and updates public/art/manifest.json.
"""
import io
import json
import sys
import zipfile
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'art'
CHECK = {r['file']: r for r in json.loads((ROOT / 'docs/art/checklist.json').read_text())}

# group -> (output size, outline px at output size, webp quality)
SPEC = {
    'units': ((256, 256), 2, 88),
    'soldiers': ((256, 256), 2, 88),
    'generic': ((256, 256), 2, 88),
    'cities': ((384, 288), 2, 88),
    'landmarks': ((384, 288), 2, 88),
    'portraits': ((256, 320), 0, 86),
    'terrain': ((128, 128), 0, 85),
    'icons': ((96, 96), 0, 90),
    'fx': ((1024, 128), 0, 88),
    'events': ((1200, 675), 0, 80),
    'ui': (None, 0, 82),
}


def outline(im: Image.Image, px: int) -> Image.Image:
    """Dark soft outline behind the sprite (alpha dilation)."""
    if px <= 0:
        return im
    a = im.getchannel('A')
    grown = a.filter(ImageFilter.MaxFilter(px * 2 + 1)).filter(ImageFilter.GaussianBlur(0.6))
    grown = grown.point(lambda v: int(v * 0.72))
    base = Image.new('RGBA', im.size, (28, 26, 22, 0))
    base.putalpha(grown)
    return Image.alpha_composite(base, im)


def process(name: str, data: bytes, report: list):
    row = CHECK.get(name)
    if not row:
        report.append(f'SKIP (not in checklist): {name}')
        return None
    group, fname = name.split('/', 1)
    stem = fname.rsplit('.', 1)[0]
    im = Image.open(io.BytesIO(data))
    want = tuple(int(v) for v in row['size'].split('x'))
    if im.size != want:
        report.append(f'WARN size {im.size} != {want}: {name} (resized)')
        im = im.resize(want, Image.LANCZOS)
    size, ol, q = SPEC[group]
    im = im.convert('RGBA')
    if size and im.size != size:
        im = im.resize(size, Image.LANCZOS)
    im = outline(im, ol)
    dst = OUT / group / f'{stem}.webp'
    dst.parent.mkdir(parents=True, exist_ok=True)
    if group in ('events', 'ui'):
        im.convert('RGB').save(dst, 'WEBP', quality=q, method=6)
    else:
        im.save(dst, 'WEBP', quality=q, method=6, alpha_quality=95)
    return group, stem


def main(paths):
    man_path = OUT / 'manifest.json'
    man = json.loads(man_path.read_text()) if man_path.exists() else {}
    man = {k: set(v) for k, v in man.items()}
    report, n = [], 0
    for p in paths:
        with zipfile.ZipFile(p) as z:
            for info in z.infolist():
                if info.is_dir():
                    continue
                name = info.filename.replace('\\', '/')
                if '..' in name.split('/') or name.startswith('/'):
                    report.append(f'SKIP (unsafe path): {name}')
                    continue
                if not name.startswith('art/'):
                    continue
                rel = name[4:]
                if rel.endswith('.txt'):
                    report.append(f'note: {rel}')
                    continue
                res = process(rel, z.read(info), report)
                if res:
                    man.setdefault(res[0], set()).add(res[1])
                    n += 1
    OUT.mkdir(parents=True, exist_ok=True)
    man_path.write_text(json.dumps({k: sorted(v) for k, v in sorted(man.items())}, indent=1) + '\n')
    total = len(CHECK)
    have = sum(len(v) for v in man.values())
    print(f'imported {n} files; pack now has {have}/{total} checklist items')
    for line in report:
        print(' ', line)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])

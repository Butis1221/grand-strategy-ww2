"""Write the owner's review queue as standalone production prompts. Run from repo root."""
import csv
import json
import re
from pathlib import Path
from collections import defaultdict

art = Path('docs/art')
brief = (art/'ART_BRIEF.md').read_text()
manifest = json.loads(Path('public/art/manifest.json').read_text())
delivered = {group+'/'+name for group, names in manifest.items() for name in names}
rules = {
    'portrait': 'Original oil portrait from a verified public-domain period reference. Head and upper chest, three-quarter face. Centre eyes at (256,250) within the circular crop. Opaque muted backdrop, correct service dress with plain insignia. Record the reference URL and licence separately.',
    'city': 'Paint a small cluster of period buildings with a patch of cobbles. Centre on x=256, ground y=352. Limit to 440 by 300 px. No square base. Ports include a quay and narrow water strip.',
    'landmark': 'Show the named landmark as it looked in 1939 with two to four neighbouring buildings. Centre x=256, ground y=352. Limit to 440 by 300 px. No square base.',
    'event': '1940s newspaper photogravure, subtle halftone and sepia. Focus on a place, civilians or a wide scene. No leader close-ups or rallies.',
    'fx': 'Eight separate sequential frames left to right in one horizontal strip, each 256 px square. Hold a consistent origin for playback at 18 fps. Keep every frame within its cell.',
    'icon': 'Original painted brass or gold icon. Clean, consistent silhouette legible at 24 px.',
    'ui': 'Paint the requested texture or panorama. For the menu leave the left third calm and dark. For paper make edges tile seamlessly.',
}
def prompt(row,correction):
    group=row['group']
    name=Path(row['file']).stem
    spec=rules.get(group,'')
    if group.startswith('unit'):
        spec='Face right in three-quarter view from 30 degrees above. No base, terrain or cast shadow. Centre x=256. '
        if name in ['fighter','tac','med','strat']:
            spec+='Aircraft centre at (256,256), wingspan at most 470 px. Nose ten degrees up.'
        elif name in ['dd','ss','cl','ca','bb','cv']:
            spec+='Waterline y=400. Hull between x=20 and 492.'
        elif name in ['inf','para','mtn']:
            spec+='Three staggered adult figures. Heads at or below y=120, feet on y=448.'
        elif name=='cav':
            spec+='One rider at a trot. Hooves on y=448.'
        else:
            spec+='Ground line y=448, maximum width 470 px.'
    fmt='Opaque JPEG, quality 88.' if row['file'].endswith('.jpg') else '32-bit RGBA PNG.'+(' Transparent background.' if group!='portrait' else '')
    return ' '.join(filter(None,[row['subject']+'.',row['notes'],correction,spec,
        'Original painterly realism, warm upper-left light and legible shapes. No text, logos, national markings, fascist or Nazi symbols, gore or watermark.',
        row['size']+' pixels.',fmt]))
redraw={}
for line in (art/'BATCH02_FEEDBACK.md').read_text().splitlines():
    for name in re.findall(r'`(units/[^\x60]+.png)`',line):
        redraw[name]=line.split('|')[-2].strip()
batches=defaultdict(list)
with (art/'ART_CHECKLIST.csv').open() as src:
    for row in csv.DictReader(src):
        file=row['file']
        if file.rsplit('.',1)[0] in delivered and file not in redraw: continue
        group='accuracy' if file in redraw else row['group']
        batches[(int(row['priority']),group)].append((file,prompt(row,redraw.get(file,''))))
with (art/'PRODUCTION_QUEUE.csv').open('w',newline='') as f:
    writer=csv.writer(f,lineterminator='\n')
    writer.writerow(['archive','path','prompt'])
    for (priority,group),rows in sorted(batches.items()):
        for i,(file,text) in enumerate(rows):
            writer.writerow([f'p{priority}-{group}-{i//12+1:02d}.zip','art/'+file,text])
print(sum(map(len,batches.values())), 'prompts including',len(redraw),'accuracy revisions')

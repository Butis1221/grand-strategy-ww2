/**
 * Generates docs/art/ART_CHECKLIST.csv and docs/art/checklist.json:
 * every image file the art pack should contain, with reference notes.
 * Run: npx tsx scripts/art-checklist.ts
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { EQUIPMENT } from '../src/data/equipment';
import { GENERALS } from '../src/data/generals';
import { NATIONS } from '../src/data/nations';
import { EVENTS } from '../src/data/events';
import { CLASSES } from '../src/data/classes';

type Row = { file: string; group: string; priority: 1 | 2 | 3; size: string; subject: string; notes: string };
const rows: Row[] = [];
const add = (r: Row) => rows.push(r);
const nat = (id: string) => NATIONS.find(n => n.id === id)?.name.en ?? id;
const SOLDIER = new Set(['inf', 'mtn', 'para', 'cav']);

// 1. Equipment sprites (one per equipment id)
for (const e of EQUIPMENT) {
  const cat = CLASSES[e.cls].cat;
  const shared = e.nations.length > 1;
  if (SOLDIER.has(e.cls) && shared) continue; // covered by per-nation soldier sprites
  const specs = Object.entries(e.specs ?? {}).map(([k, v]) => `${k}: ${v}`).join('; ');
  add({
    file: `units/${e.id}.png`, group: `unit-${cat}`, priority: 1,
    size: '512x512',
    subject: `${e.name} (${CLASSES[e.cls].name.en})`,
    notes: `In service from ${e.from}. Primary user: ${nat(e.nations[0])}${shared ? `; also ${e.nations.slice(1).map(nat).join(', ')}` : ''}. Paint in ${nat(e.nations[0])} colours/camouflage of that year. ${specs}. ${e.info.en}`,
  });
}

// 2. Per-nation soldier sprites for infantry-type classes that use shared equipment
const soldierSet = new Map<string, Set<string>>();
for (const e of EQUIPMENT) if (SOLDIER.has(e.cls) && e.nations.length > 1)
  for (const n of e.nations) (soldierSet.get(n) ?? soldierSet.set(n, new Set()).get(n)!).add(e.cls);
for (const [n, set] of [...soldierSet].sort()) for (const c of [...set].sort())
  add({
    file: `soldiers/${n}_${c}.png`, group: 'unit-soldier', priority: 1, size: '512x512',
    subject: `${nat(n)} — ${CLASSES[c as keyof typeof CLASSES].name.en}`,
    notes: `Squad of 3 soldiers (cavalry: 1–2 riders) in the 1939–41 ${nat(n)} uniform, helmet and rifle of that army.` +
      (c === 'mtn' ? ' Mountain troops: alpine caps, ice axe, coiled rope, skis optional.' : '') +
      (c === 'para' ? ' Paratroopers: jump smocks, one parachute canopy behind.' : ''),
  });

// 3. Generic fallbacks per class
for (const c of Object.values(CLASSES))
  add({ file: `generic/${c.cls}.png`, group: 'unit-generic', priority: 2, size: '512x512', subject: `Generic ${c.name.en}`, notes: 'Neutral olive-grey, no national features. Used when a nation-specific sprite is missing.' });

// 4. Portraits
for (const g of GENERALS)
  add({
    file: `portraits/${g.id}.png`, group: 'portrait', priority: 1, size: '512x640',
    subject: `${g.name} (${nat(g.nation)}, ${g.kind}, ${g.born}–${g.died ?? ''})`,
    notes: g.bio.en,
  });

// 5. Cities: regional styles × kind
const REGION: Record<string, string> = {
  western: 'France, Belgium, Luxembourg, Switzerland (stone town houses, slate roofs, Gothic church)',
  british: 'United Kingdom, Ireland (brick terraces, chimneys, Gothic spire)',
  germanic: 'Germany, Austria, Bohemia, Netherlands (half-timbered and gabled houses, onion-free church tower)',
  nordic: 'Scandinavia, Finland, Iceland, Baltic states (wooden and Hanseatic brick houses, tall spire)',
  central: 'Poland, Slovakia, Hungary (baroque town hall, twin-tower church)',
  russian: 'Soviet Union (onion domes, wooden izbas, Stalinist blocks)',
  mediterranean: 'Italy, Spain, Portugal, Greece (terracotta roofs, white walls, campanile)',
  balkan: 'Romania, Bulgaria, Yugoslavia, Croatia (Orthodox domes, red roofs)',
  middle_east: 'Turkey, Iraq, Iran, Arabia (flat roofs, mosque dome and minaret, palms)',
};
const KINDS: Record<string, string> = {
  capital: 'Large city cluster dominated by a palace/parliament with a dome and a flagpole (empty pole, no flag)',
  city: 'Medium town cluster: 4–6 houses around a church/town hall',
  industry: 'Industrial district: factory halls with saw-tooth roofs, 2–3 smoking chimneys, blast furnace',
  port: 'Harbour: quay, warehouse, dock crane, small cargo ship (water strip at the bottom)',
};
for (const [r, d] of Object.entries(REGION)) for (const [k, kd] of Object.entries(KINDS))
  add({ file: `cities/${r}_${k}.png`, group: 'city', priority: 1, size: '512x384', subject: `${k} — ${r}`, notes: `${kd}. Style: ${d}.` });

// 6. Landmarks for capitals and major cities
const map = JSON.parse(readFileSync('public/data/europe1939.json', 'utf8'));
const LANDMARK: Record<string, string> = {
  berlin: 'Brandenburg Gate with the Reichstag dome behind', warszawa: 'Royal Castle and Sigismund\'s Column', paris: 'Eiffel Tower with Haussmann buildings',
  london: 'Palace of Westminster and Big Ben by the Thames', moskva: 'Kremlin walls, Spasskaya Tower and St Basil\'s Cathedral', roma: 'Colosseum',
  bratislava: 'Bratislava Castle', kaunas: 'Kaunas Castle / Vytautas church', riga: 'House of the Blackheads and St Peter\'s spire', tallinn: 'Toompea walls and Fat Margaret tower',
  helsinki: 'Helsinki Cathedral (white, green domes)', stockholm: 'Stockholm City Hall', oslo: 'Akershus Fortress', kobenhavn: 'Christiansborg Palace',
  reykjavik: 'small harbour town with tin-roofed houses', amsterdam: 'canal houses and Westerkerk', bruxelles: 'Grand-Place town hall', luxembourg: 'Bock casemates fortress cliff',
  dublin: 'Custom House on the Liffey', baghdad: 'Abbasid palace and golden-domed mosque', tehran: 'Golestan Palace', ankara: 'Ankara Citadel',
  madrid: 'Royal Palace of Madrid', lisboa: 'Belém Tower', bern: 'Zytglogge clock tower', beograd: 'Belgrade Fortress (Kalemegdan)', budapest: 'Hungarian Parliament on the Danube',
  bucuresti: 'Romanian Athenaeum', sofia: 'Alexander Nevsky Cathedral', athens: 'Acropolis and Parthenon',
  hamburg: 'harbour with St Michael\'s church', essen: 'Ruhr coal mine headframes and Krupp works', koeln: 'Cologne Cathedral and Rhine bridge', muenchen: 'Frauenkirche',
  wien: 'St Stephen\'s Cathedral', prag: 'Prague Castle and Charles Bridge', leipzig: 'Monument to the Battle of the Nations', breslau: 'Breslau town hall', lodz: 'textile mill (Poznański)',
  lille: 'Lille belfry', lyon: 'Notre-Dame de Fourvière', marseille: 'Notre-Dame de la Garde', birmingham: 'Bullring and factories', manchester: 'cotton mills and town hall', glasgow: 'Clyde shipyard cranes',
  barcelona: 'Sagrada Família (unfinished, 1930s)', milano: 'Milan Cathedral', torino: 'Mole Antonelliana and Fiat Lingotto', napoli: 'Castel Nuovo with Vesuvius',
  leningrad: 'Admiralty spire and Peter and Paul Fortress', kiev: 'Saint Sophia Cathedral', kharkov: 'Derzhprom constructivist complex', stalingrad: 'grain elevator and tractor factory on the Volga',
  gorky: 'Nizhny Novgorod Kremlin', sevastopol: 'Sevastopol naval harbour', odessa: 'Potemkin Stairs', danzig: 'Danzig Crane gate', koenigsberg: 'Königsberg Castle', gibraltar: 'Rock of Gibraltar',
  malta: 'Valletta fortifications', istanbul: 'Hagia Sophia', narvik: 'ore harbour under mountains', baku: 'oil derricks by the Caspian', ploiesti: 'oil refinery towers',
};
for (const p of map.provinces) {
  if (p.kind === 'sea' || !LANDMARK[p.id]) continue;
  add({ file: `landmarks/${p.id}.png`, group: 'landmark', priority: p.capital ? 1 : 2, size: '512x384', subject: `${p.name} (${nat(p.owner)})`, notes: `${LANDMARK[p.id]}, as it looked c. 1939, with a few surrounding buildings.` });
}

// 7. Terrain glyphs
const TER: Record<string, string> = { P: 'plains: wheat field tufts', F: 'forest: cluster of 3 conifers', H: 'hills: two rounded grassy hills', M: 'mountains: rocky peak with snow cap', D: 'desert: dunes and a palm', S: 'marsh: reeds and water', U: 'urban outskirts: 2 tiny houses' };
for (const [k, v] of Object.entries(TER)) add({ file: `terrain/${k}.png`, group: 'terrain', priority: 3, size: '256x256', subject: v, notes: 'Small decorative glyph scattered on the map; muted, low contrast, top-down 3/4.' });

// 8. Effects (horizontal sprite sheets, 8 frames of 256x256)
for (const [k, v] of Object.entries({ explosion: 'ground explosion with fire and debris', muzzle: 'cannon muzzle flash', smoke: 'drifting smoke puff', splash: 'naval shell splash', bomb: 'aerial bomb impact', flak: 'flak burst in the air' }))
  add({ file: `fx/${k}.png`, group: 'fx', priority: 3, size: '2048x256', subject: v, notes: '8 frames left→right, each 256x256, transparent background.' });

// 9. UI icons
for (const [k, v] of Object.entries({
  production: 'factory', generals: 'officer cap with star', diplomacy: 'handshake/treaty scroll', encyclopedia: 'open book', chronicle: 'folded newspaper', menu: 'three bars',
  funds: 'stack of gold coins', industry: 'gear and chimney', oil: 'oil barrel', resources: 'ore cart', manpower: 'soldier helmet', supply: 'supply crate', no_supply: 'crossed-out supply crate',
  entrench: 'sandbags', fort: 'bunker', xp: 'gold chevron', attack: 'crossed swords', defence: 'shield', move: 'boots', airstrike: 'diving plane', naval: 'anchor', rail: 'rail track',
}))
  add({ file: `icons/${k}.png`, group: 'icon', priority: 3, size: '128x128', subject: v, notes: 'Flat-ish painted icon, gold/brass on transparent, readable at 24px.' });

// 10. Event illustrations
for (const e of EVENTS)
  add({ file: `events/${e.id}.jpg`, group: 'event', priority: 3, size: '1200x675', subject: `${e.title.en} (${e.date})`, notes: e.text.en });

// 11. Menu / backgrounds
add({ file: 'ui/menu_bg.jpg', group: 'ui', priority: 2, size: '2560x1440', subject: 'Main menu background', notes: 'Dramatic painted panorama of a 1940 European battlefield at dusk: tanks, infantry, aircraft overhead, ruined town; leave the left third calm for the menu.' });
add({ file: 'ui/paper.jpg', group: 'ui', priority: 3, size: '1024x1024', subject: 'Seamless aged-paper texture', notes: 'Tileable, warm, subtle.' });

mkdirSync('docs/art', { recursive: true });
const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
writeFileSync('docs/art/ART_CHECKLIST.csv', 'file,group,priority,size,subject,notes\n' + rows.map(r => [r.file, r.group, r.priority, r.size, esc(r.subject), esc(r.notes)].join(',')).join('\n') + '\n');
writeFileSync('docs/art/checklist.json', JSON.stringify(rows, null, 1));
const cnt: Record<string, number> = {};
for (const r of rows) cnt[`${r.group} P${r.priority}`] = (cnt[`${r.group} P${r.priority}`] ?? 0) + 1;
console.log(rows.length, cnt);

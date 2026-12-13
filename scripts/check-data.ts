import './check-hex';
import './check-command';
import './check-atlas';
import './check-audio';
// Validates that every province / equipment / general referenced by the data files exists.
import { readFileSync } from 'node:fs';
import { setMap, P } from '../src/game/map';
import { DEPLOYMENT } from '../src/data/scenario1939';
import { EVENTS } from '../src/data/events';
import { EQUIP_BY_ID } from '../src/data/equipment';
import { GENERAL_BY_ID, GENERALS } from '../src/data/generals';
import { NATION_BY_ID, NATIONS } from '../src/data/nations';

setMap(JSON.parse(readFileSync(new URL('../public/data/europe1939.json', import.meta.url), 'utf8')));
const errors: string[] = [];
const prov = (p: string, where: string) => { if (!P[p]) errors.push(`unknown province "${p}" in ${where}`); };
const equip = (e: string, where: string) => { if (!EQUIP_BY_ID[e]) errors.push(`unknown equipment "${e}" in ${where}`); };
const gen = (g: string | undefined, nation: string, where: string) => {
  if (!g) return;
  const d = GENERAL_BY_ID[g];
  if (!d) errors.push(`unknown general "${g}" in ${where}`);
  else if (d.nation !== nation) errors.push(`general ${g} (${d.nation}) assigned to ${nation} in ${where}`);
};
for (const n of NATIONS) if (n.capital) prov(n.capital, `nation ${n.id}`);
for (const d of DEPLOYMENT) { prov(d[1], 'deployment'); equip(d[2], 'deployment'); gen(d[4], d[0], `deployment ${d[3]}`); if (!NATION_BY_ID[d[0]]) errors.push(`unknown nation ${d[0]}`); }
const ids = new Set<string>();
for (const e of EVENTS) {
  if (ids.has(e.id)) errors.push(`duplicate event ${e.id}`); ids.add(e.id);
  if (e.place) prov(e.place, `event ${e.id} place`);
  const all = [...e.effects, ...(e.choice?.altEffects ?? [])];
  for (const f of all) {
    if (f.t === 'transfer') f.provs.forEach(p => prov(p, `event ${e.id} transfer`));
    if (f.t === 'fort') f.provs.forEach(p => prov(p, `event ${e.id} fort`));
    if (f.t === 'removeUnits') f.provs.forEach(p => prov(p, `event ${e.id} removeUnits`));
    if (f.t === 'convertUnits') f.provs?.forEach(p => prov(p, `event ${e.id} convert`));
    if (f.t === 'moveUnits') [...f.fromProvs, ...f.to].forEach(p => prov(p, `event ${e.id} moveUnits`));
    if (f.t === 'spawn' || f.t === 'invade') {
      for (const d of f.units) { prov(d[1], `event ${e.id} unit ${d[3]}`); equip(d[2], `event ${e.id}`); gen(d[4], d[0], `event ${e.id} ${d[3]}`); }
      if (f.t === 'spawn') f.near?.forEach(p => prov(p, `event ${e.id} near`));
      if (f.t === 'invade') [...f.targets, ...f.staging].forEach(p => prov(p, `event ${e.id} invade`));
    }
  }
}
const gids = new Set<string>();
for (const g of GENERALS) { if (gids.has(g.id)) errors.push(`duplicate general ${g.id}`); gids.add(g.id); if (!NATION_BY_ID[g.nation]) errors.push(`general ${g.id} nation ${g.nation}`); }
const eqIds = new Set<string>();
for (const e of Object.values(EQUIP_BY_ID)) for (const n of e.nations) if (!NATION_BY_ID[n]) errors.push(`equipment ${e.id} lists unknown nation ${n}`);
void eqIds;
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log(`data OK: ${Object.keys(P).length} provinces, ${DEPLOYMENT.length} starting units, ${EVENTS.length} events, ${GENERALS.length} leaders, ${Object.keys(EQUIP_BY_ID).length} equipment types`);

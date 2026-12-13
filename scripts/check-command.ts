import assert from 'node:assert/strict';
import { readFileSync,statSync } from 'node:fs';
import { setMap,P } from '../src/game/map';
import { createGame } from '../src/game/state';
import { award,career,roles } from '../src/game/command';
import { activeSkills,attack,attackTargets,deploySites,previewCombat,buildUnit } from '../src/game/rules';
import { EQUIPMENT,EQUIP_BY_ID } from '../src/data/equipment';
import { GENERALS,GENERAL_BY_ID } from '../src/data/generals';
import { CLASSES } from '../src/data/classes';

setMap(JSON.parse(readFileSync('public/data/europe1939.json','utf8')));
const game=createGame('GER');
const units=Object.values(game.units);
const a=units.find(u=>u.nation==='GER' && CLASSES[u.cls].cat==='land' && attackTargets(game,u).length)!;
const q=attackTargets(game,a)[0];
const d=units.find(u=>u.prov===q && CLASSES[u.cls].cat==='land')!;
a.general='rommel';
const before=previewCombat(game,a,d);
assert(attack(game,a,q,[]).ok);
assert(game.commandXP!.rommel>=5);
const test={...a,hero:'carius',cls:'mtank' as const,equip:'pz3e'};
assert(activeSkills(game,test,d,q,'att').includes('tank_ace'));
assert(!activeSkills(game,{...test,cls:'inf'},d,q,'att').includes('tank_ace'));
const normal=previewCombat(game,test,d);
award(game,test,60);
assert(previewCombat(game,test,d).dmgDef>normal.dmgDef);
assert.equal(career(game,GENERAL_BY_ID.carius).level,3);
assert.equal(career(game,GENERAL_BY_ID.carius).rank,Math.min(5,GENERAL_BY_ID.carius.rank+1));
assert.deepEqual(JSON.parse(JSON.stringify(game)).commandXP,game.commandXP);
award(game,test,500);
assert.equal(career(game,GENERAL_BY_ID.rommel).level,10);
assert.equal(career(game,GENERAL_BY_ID.carius).rank,5);
assert(before.dmgDef>0);
assert.equal(Object.keys(roles).length,Object.keys(CLASSES).length);
for(const e of EQUIPMENT){
  if(/tank|^td$/.test(e.cls)) statSync('public/art/units/'+e.id+'.webp');
  for(const p of deploySites(game,'GER',e)){
    assert(P[p].city||P[p].capital);
    assert((P[p].ind??0)>=roles[e.cls][1]);
    if(CLASSES[e.cls].cat==='naval')assert(P[p].port);
  }
}
const funds=game.nations.GER.funds;
const outside=Object.values(P).find(p=>p.owner==='GER'&&!p.city&&!p.capital)!;
assert.equal(buildUnit(game,'GER',EQUIP_BY_ID.pz3e,outside.id,[]),null);
assert.equal(game.nations.GER.funds,funds);
for(const l of GENERALS)assert(statSync('public/audio/orders/'+l.id+'.mp3').size>2000);
console.log('Command, progression, class, equipment and production checks passed');

const manifest=JSON.parse(readFileSync('public/art/manifest.json','utf8'));
for(const l of GENERALS){
  assert(manifest.portraits.includes(l.id));
  assert(statSync('public/art/portraits/'+l.id+'.webp').size>2000);
}
const free=deploySites(game,'GER',EQUIP_BY_ID.pz3e)[0];
assert(free);
game.provinces[free].dmg=1;
assert(!deploySites(game,'GER',EQUIP_BY_ID.pz3e).includes(free));
game.provinces[free].dmg=0;
assert(buildUnit(game,'GER',EQUIP_BY_ID.pz3e,free,[]));
assert(!deploySites(game,'GER',EQUIP_BY_ID.pz3e).includes(free));

import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {P,setMap,LAND,SEA} from '../src/game/map';
import {pitch,regions} from '../src/game/hex';
import {allMoves,encirclement,maxMove,previewCombat,moveUnit,cat} from '../src/game/rules';
import {createGame,migrateHexes,rebuildIdx,unitsAt} from '../src/game/state';
import {EVENTS} from '../src/data/events';
import {GENERALS} from '../src/data/generals';
const raw=JSON.parse(readFileSync('public/data/europe1939.json','utf8'));
setMap(raw);
for(const id of [...LAND,...SEA]){
  const p=P[id];
  assert(p.adj.length<=6 && new Set(p.adj).size===p.adj.length);
  for(const key of p.adj){
    assert(P[key].adj.includes(id));
    assert(Math.abs(Math.hypot(p.x-P[key].x,p.y-P[key].y)-pitch)<.001);
  }
}
assert.equal(Object.keys(regions).length,raw.provinces.length);
const g=createGame('GER');
const units=Object.values(g.units);
assert.equal(new Set(units.map(u=>u.prov)).size,units.length);
for(const u of units)for(const [key,m] of allMoves(g,u)){
  assert.equal(m.path[0],u.prov);
  assert.equal(m.path.at(-1),key);
  assert(m.path.length-1<=maxMove(u));
  for(let i=1;i<m.path.length;i++)assert(P[m.path[i-1]].adj.includes(m.path[i]));
  if(unitsAt(g,key).length)assert(m.capture&&cat(u)==='land'&&unitsAt(g,key).every(v=>cat(v)!=='land'));
}
const attacker=units.find(u=>u.nation==='GER'&&u.cls==='inf')!;
const target=units.find(u=>u.nation==='POL'&&u.cls==='inf')!;
const center=P.berlin;
assert.equal(center.adj.length,6);
const battle=(sides:number[])=>{
  g.units={};
  target.prov=center.id;g.units[target.id]=target;
  for(const i of sides)g.units[500+i]={...attacker,id:500+i,prov:center.adj[i]};
  rebuildIdx(g);
  return previewCombat(g,g.units[500],target).dmgDef;
};
const base=battle([0]);
const two=battle([0,1]);
assert.equal(encirclement(g,target).penalty,20);
assert.equal(battle([0,3]),two);
const four=battle([0,2,3,5]);
assert.equal(encirclement(g,target).penalty,40);
assert(four>two && two>base);
assert(!moveUnit(g,target,'paris',[],{prov:'paris',capture:true,path:['berlin','paris'],mode:'march'}));
const old=createGame('GER');
for(const key of Object.keys(old.provinces))if(key.startsWith('@'))delete old.provinces[key];
const formation=Object.values(old.units);
formation[1].prov=formation[0].prov;
migrateHexes(old);
assert.equal(Object.keys(old.provinces).length,LAND.length+SEA.length);
assert.equal(new Set(formation.map(u=>u.prov)).size,formation.length);
const archive=readFileSync('public/art/archive.html','utf8');
const manifest=JSON.parse(readFileSync('public/art/manifest.json','utf8'));
for(const name of [...EVENTS.map(e=>'events/'+e.id),...GENERALS.filter(x=>x.nation==='GER').map(x=>'portraits/'+x.id)]){
  assert(archive.includes('id="'+name+'"'));
  assert(manifest[name.split('/')[0]].includes(name.split('/')[1]));
  assert(statSync('public/art/'+name+'.webp').size>1000);
}
console.log('Hex routes, distinct cells, flank penalties, save migration and archive credits OK');

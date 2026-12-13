// Headless all-AI simulation: plays the campaign with every nation controlled by the AI
// and prints a summary per quarter. Usage: npm run sim -- [turns]
import { readFileSync } from 'node:fs';
import { setMap, LAND } from '../src/game/map';
import { createGame, unitsOf, ctrl } from '../src/game/state';
import { runAllAI, startNewTurn } from '../src/game/turn';
import type { Fx } from '../src/game/rules';
import { resolveChoice } from '../src/game/events';

setMap(JSON.parse(readFileSync(new URL('../public/data/europe1939.json', import.meta.url), 'utf8')));
const turns = +(process.argv[2] ?? 80);
const g = createGame('NONE');
const t0 = Date.now();
const fired: string[] = [];
for (let i = 0; i < turns && !g.gameOver; i++) {
  const fx: Fx[] = [];
  const t = Date.now();
  runAllAI(g, fx);
  const ai = Date.now() - t;
  const shown = startNewTurn(g, fx);
  for (const id of [...g.pendingEvents]) resolveChoice(g, id, true, fx);
  const occupied = new Set<string>();
  for(const u of Object.values(g.units)){
    if(occupied.has(u.prov))throw Error('Overlapping units at '+u.prov+' turn '+g.turn);
    occupied.add(u.prov);
  }
  fired.push(...shown.map(s => `${g.date} ${s}`));
  if (g.turn % 13 === 0 || i === turns - 1) {
    const count = (n: string) => LAND.filter(p => ctrl(g, p) === n).length;
    const summary = ['GER', 'POL', 'FRA', 'ENG', 'SOV', 'ITA', 'FIN', 'VIC', 'YUG', 'GRE', 'USA']
      .map(n => `${n}:${count(n)}p/${unitsOf(g, n).length}u/${Math.round(g.nations[n].funds)}$${g.nations[n].alive ? '' : '✝'}${g.nations[n].exile ? '(ex)' : ''}`).join(' ');
    console.log(`T${g.turn} ${g.date} ai=${ai}ms | ${summary}`);
  }
}
console.log('\nEvents:\n' + fired.join('\n'));
console.log(`\n${turns} turns in ${((Date.now() - t0) / 1000).toFixed(1)}s, battles=${g.stats.battles}, gameOver=${JSON.stringify(g.gameOver)}`);

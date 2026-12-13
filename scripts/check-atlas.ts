import { readFileSync, readdirSync, statSync } from 'node:fs';
import type { MapData } from '../src/game/types';

const root = 'public/relief/';
const map = JSON.parse(readFileSync('public/data/europe1939.json', 'utf8')) as MapData;
const major = 'Rhine Meuse Seine Loire Elbe Oder Vistula Danube Dnieper Don Volga Neva Po'.split(' ');
const names = new Set(map.rivers?.map(([name]) => name));
for (const name of major) if (!names.has(name)) throw Error('Missing river ' + name);
if (!map.lakes?.length) throw Error('Missing lakes');
for (const [name, rank, path] of [...map.rivers!, ...map.lakes]) {
  if (!Number.isFinite(rank) || path.length < 4 || path.length % 2 || !path.every(Number.isFinite)) {
    throw Error('Invalid water geometry ' + name);
  }
}

// Read the dimensions of the lossy WebP files emitted by build_relief.py.
function verifyTile(name: string, width: number, height: number) {
  const data = readFileSync(root + name + '.webp');
  if (data.toString('ascii', 8, 16) !== 'WEBPVP8 ' ||
      (data.readUInt16LE(26) & 0x3fff) !== width || (data.readUInt16LE(28) & 0x3fff) !== height) {
    throw Error('Expected ' + width + ' × ' + height + ' WebP for ' + name);
  }
}
const w = map.meta.width * 2, h = map.meta.height * 2;
verifyTile('atlas', w / 4, h / 4);
for (let y = 0; y < h; y += 2048) {
  for (let x = 0; x < w; x += 2048) {
    verifyTile(x / 2048 + '-' + y / 2048, Math.min(2048, w - x), Math.min(2048, h - y));
  }
}
const bytes = readdirSync(root).reduce((sum, name) => sum + statSync(root + name).size, 0);
if (bytes > 25e6) throw Error('Map download budget');
console.log('Atlas', {bytes, rivers: map.rivers!.length, lakes: map.lakes.length});

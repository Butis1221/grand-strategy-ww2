import { readFileSync, readdirSync, statSync } from 'node:fs';
const root = 'public/audio/';
const credits = readFileSync(root + 'CREDITS.md', 'utf8').split('\n');
const bank = JSON.parse(readFileSync(root + 'manifest.json', 'utf8'));
for (const track of ['menu', 'calm', 'base', 'tension', 'battle']) {
  for (const ext of ['ogg', 'mp3']) statSync(root + 'score-' + track + '.' + ext);
}
const mapBytes = readdirSync('public/relief').reduce((sum, name) => sum + statSync('public/relief/' + name).size, 0);
if (mapBytes > 25e6) throw Error('Map download budget');
console.log('Relief bytes', mapBytes);
for (const [id, e] of Object.entries<any>(bank)) {
  if (e.files.length < 3 || e.files.length > 6 || e.layers.some((l: any) => !bank[l.id])) throw Error(id);
  for (const file of e.files) for (const ext of ['ogg', 'mp3']) statSync(root + file + '.' + ext);
}
for (const ext of ['ogg', 'mp3']) {
  let music = 0,
    sfx = 0;
  for (const name of readdirSync(root)) {
    if (
      /\.(wav|ogg|mp3|m4a|flac|opus)$/i.test(name) &&
      !credits.some((line) => line.startsWith(name + ' | https://') && line.split('|').filter((v) => v.trim()).length === 4)
    )
      throw Error('Missing audio credit ' + name);
    if (!name.endsWith('.' + ext)) continue;
    const size = statSync(root + name).size;
    if (name.startsWith('score-')) music += size;
    else sfx += size;
  }
  console.log(ext, { music, sfx });
  if (music > 15e6 || sfx > 6e6) throw Error('Audio download budget');
}

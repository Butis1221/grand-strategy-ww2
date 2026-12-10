import { hasArt, artUrl } from './assets';
import type { GeneralDef } from '../game/types';
import { NATION_BY_ID } from '../data/nations';

/**
 * Procedural, stylised commander portraits (original illustrations, not likenesses).
 * Uniform, headgear and insignia follow each army and branch; a few well-known traits
 * (a monocle, a beret, a famous moustache) are added for character.
 * Real artwork can be dropped in public/portraits/<id>.webp – see portraitUrl().
 */

const UNIFORM: Record<string, { army: string; navy: string; air: string; tab: string; cap: string; band: string }> = {
  GER: { army: '#5d6553', navy: '#1e2638', air: '#4e5a6c', tab: '#c9a640', cap: '#5d6553', band: '#2b2f27' },
  SOV: { army: '#6b6a3c', navy: '#1c2337', air: '#55603e', tab: '#b8282c', cap: '#6b6a3c', band: '#b8282c' },
  ENG: { army: '#8a7a50', navy: '#1b2234', air: '#4d6180', tab: '#b52a2e', cap: '#8a7a50', band: '#b52a2e' },
  USA: { army: '#5d5a3d', navy: '#1b2340', air: '#5d5a3d', tab: '#c9a640', cap: '#5d5a3d', band: '#3c3a28' },
  FRA: { army: '#7d7a56', navy: '#1c2236', air: '#3d4d70', tab: '#c9a640', cap: '#26355f', band: '#c9a640' },
  VIC: { army: '#7d7a56', navy: '#1c2236', air: '#3d4d70', tab: '#c9a640', cap: '#26355f', band: '#c9a640' },
  ITA: { army: '#6e6f55', navy: '#1d2438', air: '#4c5f7d', tab: '#e8e4d8', cap: '#6e6f55', band: '#2d2e22' },
  POL: { army: '#6b6d47', navy: '#1c2236', air: '#4a5a72', tab: '#c9a640', cap: '#6b6d47', band: '#8b1f2a' },
  FIN: { army: '#6f716a', navy: '#1c2236', air: '#55606e', tab: '#c9a640', cap: '#6f716a', band: '#3a3c36' },
};
const DEFAULT_U = { army: '#6a6b55', navy: '#1d2438', air: '#4e5d74', tab: '#c9a640', cap: '#6a6b55', band: '#33352a' };

type Head = 'peaked' | 'kepi' | 'beret' | 'helmet' | 'flying' | 'sidecap' | 'ushanka' | 'hood' | 'tanker' | 'bare' | 'navy';
interface Special { head?: Head; mustache?: 0 | 1 | 2; monocle?: boolean; glasses?: boolean; bald?: boolean; female?: boolean; beard?: boolean }
const SPECIAL: Record<string, Special> = {
  model: { monocle: true }, brooke: { glasses: true }, montgomery: { head: 'beret' }, patton: { head: 'helmet' }, ridgway: { head: 'helmet' }, gavin: { head: 'helmet' },
  degaulle: { head: 'kepi' }, gamelin: { head: 'kepi', mustache: 1 }, weygand: { head: 'kepi', mustache: 1 }, georges: { head: 'kepi', mustache: 1 }, giraud: { head: 'kepi', mustache: 2 },
  huntziger: { head: 'kepi' }, billotte: { head: 'kepi', mustache: 1 }, pretelat: { head: 'kepi', mustache: 1 }, leclerc: { head: 'kepi' }, koenig: { head: 'kepi' }, delattre: { head: 'kepi' }, juin: { head: 'kepi' },
  dentz: { head: 'kepi', mustache: 1 }, nogues: { head: 'kepi' },
  budyonny: { mustache: 2 }, voroshilov: {}, mannerheim: { mustache: 1 }, gort: { mustache: 1 }, dowding: { mustache: 1 }, harris: { mustache: 1 }, ruge: { mustache: 1 }, cakmak: { mustache: 1 }, guisan: { mustache: 1 },
  kutrzeba: { mustache: 1 }, rydz: { bald: true }, eisenhower: { bald: true }, badoglio: { }, balbo: { beard: true, head: 'flying' },
  galland: { head: 'flying', mustache: 1 }, hartmann: { head: 'flying' }, marseille: { head: 'flying' }, bader: { head: 'flying' }, pattle: { head: 'flying' }, johnson: { head: 'flying' }, gibson: { head: 'flying' },
  marin_la_meslee: { head: 'flying' }, clostermann: { head: 'flying' }, skalski: { head: 'flying' }, urbanowicz: { head: 'flying' }, pokryshkin: { head: 'flying' }, kozhedub: { head: 'flying' },
  litvyak: { head: 'flying', female: true }, juutilainen: { head: 'flying' }, cantacuzino: { head: 'flying' }, szentgyorgyi: { head: 'flying' }, gabreski: { head: 'flying', mustache: 1 }, visconti: { head: 'flying' },
  pavlichenko: { head: 'sidecap', female: true }, zaitsev: { head: 'ushanka' }, hayha: { head: 'hood' }, murphy: { head: 'helmet' }, winters: { head: 'helmet' }, mayne: { head: 'beret' },
  carius: { head: 'tanker' }, lavrinenko: { head: 'tanker' }, kolobanov: { head: 'tanker' }, abrams: { head: 'helmet' }, prien: { head: 'navy', beard: true }, delapenne: { head: 'navy' },
};

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: number) { let s = seed || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; }
const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return '#' + [c(n >> 16), c((n >> 8) & 255), c(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
};

export function portraitSvg(gd: GeneralDef): string {
  const r = rng(hash(gd.id));
  const sp = SPECIAL[gd.id] ?? {};
  const u = UNIFORM[gd.nation] ?? DEFAULT_U;
  const branch = gd.kind === 'admiral' ? 'navy' : gd.kind === 'air' ? 'air' : 'army';
  const coat = u[branch];
  const nationColor = '#' + (NATION_BY_ID[gd.nation]?.color ?? 0x777777).toString(16).padStart(6, '0');
  const born = +(gd.born ?? '1895');
  const old = born < 1886, mid = born < 1897;
  const skins = ['#e9c4a4', '#e2b893', '#d9ab86', '#edcbb0', '#dcb08e'];
  const skin = skins[Math.floor(r() * skins.length)];
  const skinD = shade(skin, 0.86);
  const hairs = old ? ['#cfcfcf', '#b9b9b6', '#e0e0dc'] : mid ? ['#6b5a48', '#8a8a86', '#4a3c30', '#9b9690'] : ['#3a2a1e', '#5a4330', '#b08a52', '#2a2420', '#7a5a38'];
  const hair = hairs[Math.floor(r() * hairs.length)];
  const fw = 21 + r() * 4, fh = 27 + r() * 3, jaw = r() * 4;
  const eyeY = 70 + r() * 2, eyeDx = 8 + r() * 1.5;
  const head: Head = sp.head ?? (gd.kind === 'admiral' ? 'navy' : gd.kind === 'hero' ? (gd.traits.includes('ace') ? 'flying' : gd.traits.includes('tank_ace') ? 'tanker' : 'sidecap') : gd.nation === 'FRA' || gd.nation === 'VIC' ? 'kepi' : 'peaked');
  const female = !!sp.female;

  const parts: string[] = [];
  parts.push(`<defs><radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${shade(nationColor, 1.35)}"/><stop offset="1" stop-color="${shade(nationColor, 0.45)}"/></radialGradient>
  <linearGradient id="coat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(coat, 1.15)}"/><stop offset="1" stop-color="${shade(coat, 0.75)}"/></linearGradient>
  <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${skin}"/><stop offset="1" stop-color="${skinD}"/></linearGradient></defs>`);
  parts.push(`<rect width="120" height="150" fill="url(#bg)"/>`);
  parts.push(`<circle cx="60" cy="60" r="48" fill="#fff" opacity="0.06"/>`);
  // shoulders & uniform
  parts.push(`<path d="M4 150 C 10 116, 32 104, 60 102 C 88 104, 110 116, 116 150 Z" fill="url(#coat)"/>`);
  parts.push(`<path d="M44 104 L60 132 L76 104 L70 102 L60 118 L50 102 Z" fill="${shade(coat, 0.65)}"/>`);
  if (branch === 'navy') parts.push(`<path d="M52 104 L60 124 L68 104 Z" fill="#f2f2ee"/><path d="M57 108 L60 126 L63 108 Z" fill="#1a1a1a"/>`);
  else parts.push(`<path d="M53 103 L60 118 L67 103 Z" fill="${shade(coat, 1.25)}"/>`);
  // collar tabs and shoulder boards
  if (gd.kind !== 'hero') {
    parts.push(`<path d="M46 106 l7 0 l-3 9 l-7 -2 z" fill="${u.tab}"/><path d="M74 106 l-7 0 l3 9 l7 -2 z" fill="${u.tab}"/>`);
    parts.push(`<rect x="14" y="114" width="20" height="6" rx="2" fill="${shade(u.tab, 0.9)}" transform="rotate(-18 24 117)"/><rect x="86" y="114" width="20" height="6" rx="2" fill="${shade(u.tab, 0.9)}" transform="rotate(18 96 117)"/>`);
    for (let i = 0; i < Math.min(gd.rank, 5); i++) parts.push(`<circle cx="${18 + i * 4}" cy="${119 - i * 1.3}" r="1.2" fill="#fff4c0"/>`);
  }
  // ribbons
  const ribbonColors = ['#b8282c', '#2a5ea8', '#f4c62a', '#2f8a4a', '#e8e4d8', '#7a3a8a'];
  const nRib = Math.min(6, gd.rank + (gd.kind === 'hero' ? 2 : 0));
  for (let i = 0; i < nRib; i++) parts.push(`<rect x="${74 + (i % 3) * 6}" y="${120 + Math.floor(i / 3) * 4}" width="5.5" height="3" fill="${ribbonColors[(i + Math.floor(r() * 6)) % 6]}"/>`);
  // neck & head
  parts.push(`<path d="M50 92 L50 106 Q60 112 70 106 L70 92 Z" fill="${skinD}"/>`);
  parts.push(`<ellipse cx="${60 - fw}" cy="72" rx="3.5" ry="6" fill="${skinD}"/><ellipse cx="${60 + fw}" cy="72" rx="3.5" ry="6" fill="${skinD}"/>`);
  parts.push(`<path d="M${60 - fw} 66 Q${60 - fw} ${66 - fh} 60 ${66 - fh} Q${60 + fw} ${66 - fh} ${60 + fw} 66 L${60 + fw - 1} 80 Q${60 + fw - 4 - jaw} ${66 + fh} 60 ${68 + fh} Q${60 - fw + 4 + jaw} ${66 + fh} ${60 - fw + 1} 80 Z" fill="url(#skin)"/>`);
  // hair (visible under caps on the sides)
  if (female) parts.push(`<path d="M${60 - fw - 3} 70 Q${60 - fw - 6} 98 ${60 - fw + 6} 100 L${60 - fw + 3} 66 Z M${60 + fw + 3} 70 Q${60 + fw + 6} 98 ${60 + fw - 6} 100 L${60 + fw - 3} 66 Z" fill="${hair}"/>`);
  if (!sp.bald) parts.push(`<path d="M${60 - fw} 64 Q${60 - fw + 2} ${48} 60 ${44} Q${60 + fw - 2} 48 ${60 + fw} 64 L${60 + fw - 3} 58 Q60 52 ${60 - fw + 3} 58 Z" fill="${hair}"/>`);
  else parts.push(`<path d="M${60 - fw} 70 Q${60 - fw} 60 ${60 - fw + 4} 58 L${60 - fw + 3} 72 Z M${60 + fw} 70 Q${60 + fw} 60 ${60 + fw - 4} 58 L${60 + fw - 3} 72 Z" fill="${hair}"/>`);
  // face
  const browTilt = r() * 2 - 1;
  parts.push(`<path d="M${60 - eyeDx - 5} ${eyeY - 5 + browTilt} L${60 - eyeDx + 4} ${eyeY - 6}" stroke="${shade(hair, 0.7)}" stroke-width="1.8" stroke-linecap="round"/><path d="M${60 + eyeDx + 5} ${eyeY - 5 + browTilt} L${60 + eyeDx - 4} ${eyeY - 6}" stroke="${shade(hair, 0.7)}" stroke-width="1.8" stroke-linecap="round"/>`);
  parts.push(`<ellipse cx="${60 - eyeDx}" cy="${eyeY}" rx="2.6" ry="1.6" fill="#f6f1ea"/><ellipse cx="${60 + eyeDx}" cy="${eyeY}" rx="2.6" ry="1.6" fill="#f6f1ea"/><circle cx="${60 - eyeDx}" cy="${eyeY}" r="1.2" fill="#2a2a2a"/><circle cx="${60 + eyeDx}" cy="${eyeY}" r="1.2" fill="#2a2a2a"/>`);
  parts.push(`<path d="M60 ${eyeY + 1} L${58 - r()} ${eyeY + 11} L61.5 ${eyeY + 12}" stroke="${shade(skin, 0.72)}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`);
  const mouthW = 5 + r() * 2, smile = gd.id === 'kesselring' ? 2.5 : r() * 1.2 - 0.6;
  parts.push(`<path d="M${60 - mouthW} ${eyeY + 18} Q60 ${eyeY + 18 + smile} ${60 + mouthW} ${eyeY + 18}" stroke="${shade(skin, 0.6)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
  if (old) parts.push(`<path d="M${60 - fw + 5} ${eyeY + 6} q3 4 2 9 M${60 + fw - 5} ${eyeY + 6} q-3 4 -2 9" stroke="${shade(skin, 0.78)}" stroke-width="0.9" fill="none"/>`);
  if (sp.mustache === 1) parts.push(`<path d="M${60 - 7} ${eyeY + 15} Q60 ${eyeY + 12} ${60 + 7} ${eyeY + 15} Q60 ${eyeY + 16.5} ${60 - 7} ${eyeY + 15} Z" fill="${shade(hair, 0.9)}"/>`);
  if (sp.mustache === 2) parts.push(`<path d="M${60 - 16} ${eyeY + 10} Q${60 - 10} ${eyeY + 20} 60 ${eyeY + 14} Q${60 + 10} ${eyeY + 20} ${60 + 16} ${eyeY + 10} Q${60 + 9} ${eyeY + 17} 60 ${eyeY + 16.5} Q${60 - 9} ${eyeY + 17} ${60 - 16} ${eyeY + 10} Z" fill="${shade(hair, 0.85)}"/>`);
  if (sp.beard) parts.push(`<path d="M${60 - fw + 3} 80 Q60 ${70 + fh + 6} ${60 + fw - 3} 80 Q60 ${66 + fh} ${60 - fw + 3} 80 Z" fill="${shade(hair, 0.85)}" opacity="0.9"/>`);
  if (sp.glasses) parts.push(`<circle cx="${60 - eyeDx}" cy="${eyeY}" r="4.6" fill="none" stroke="#222" stroke-width="1.1"/><circle cx="${60 + eyeDx}" cy="${eyeY}" r="4.6" fill="none" stroke="#222" stroke-width="1.1"/><path d="M${60 - eyeDx + 4.6} ${eyeY} H${60 + eyeDx - 4.6}" stroke="#222" stroke-width="1.1"/>`);
  if (sp.monocle) parts.push(`<circle cx="${60 + eyeDx}" cy="${eyeY}" r="4.8" fill="#dfefff" fill-opacity="0.25" stroke="#c9a640" stroke-width="1.2"/><path d="M${60 + eyeDx + 4} ${eyeY + 3} q6 12 2 30" stroke="#c9a640" stroke-width="0.7" fill="none"/>`);
  // headgear
  const top = 66 - fh;
  const capCol = branch === 'navy' ? '#1b2234' : branch === 'air' ? coat : u.cap;
  const badge = gd.nation === 'SOV' ? `<polygon points="60,${top + 4} 62,${top + 9} 67.5,${top + 9} 63,${top + 12.5} 64.6,${top + 18} 60,${top + 14.6} 55.4,${top + 18} 57,${top + 12.5} 52.5,${top + 9} 58,${top + 9}" fill="#d42a2a" stroke="#f4c62a" stroke-width="0.6"/>`
    : `<circle cx="60" cy="${top + 11}" r="3.6" fill="#e3c25a" stroke="#8a6a20" stroke-width="0.8"/>`;
  switch (head) {
    case 'peaked': case 'navy':
      parts.push(`<path d="M${60 - fw - 9} ${top + 9} Q60 ${top - 14} ${60 + fw + 9} ${top + 9} Q60 ${top + 4} ${60 - fw - 9} ${top + 9} Z" fill="${shade(capCol, 1.1)}"/>`);
      parts.push(`<rect x="${60 - fw - 1}" y="${top + 7}" width="${2 * fw + 2}" height="9" rx="2" fill="${head === 'navy' ? '#111' : u.band}"/>`);
      parts.push(`<path d="M${60 - fw + 1} ${top + 15} Q60 ${top + 25} ${60 + fw - 1} ${top + 15} L${60 + fw - 3} ${top + 16} Q60 ${top + 21} ${60 - fw + 3} ${top + 16} Z" fill="#141414"/>`);
      if (head === 'navy') parts.push(`<path d="M${60 - fw + 4} ${top + 17} Q60 ${top + 21} ${60 + fw - 4} ${top + 17}" stroke="#e3c25a" stroke-width="1.3" fill="none"/>`);
      parts.push(badge);
      break;
    case 'kepi':
      parts.push(`<path d="M${60 - fw + 2} ${top + 14} L${60 - fw + 5} ${top - 10} L${60 + fw - 5} ${top - 10} L${60 + fw - 2} ${top + 14} Z" fill="${u.cap}"/>`);
      parts.push(`<rect x="${60 - fw + 3}" y="${top + 8}" width="${2 * fw - 6}" height="6" fill="${u.band}"/><rect x="${60 - fw + 4}" y="${top - 2}" width="${2 * fw - 8}" height="2" fill="#e3c25a"/><rect x="${60 - fw + 4}" y="${top + 3}" width="${2 * fw - 8}" height="1.6" fill="#e3c25a"/>`);
      parts.push(`<path d="M${60 - fw + 2} ${top + 14} Q60 ${top + 22} ${60 + fw - 2} ${top + 14} Z" fill="#141414"/>`);
      break;
    case 'beret':
      parts.push(`<path d="M${60 - fw - 6} ${top + 12} Q${60 - fw - 4} ${top - 10} ${60 + 6} ${top - 6} Q${60 + fw + 12} ${top} ${60 + fw + 6} ${top + 10} Q60 ${top + 14} ${60 - fw - 6} ${top + 12} Z" fill="#1d1d1f"/>`);
      parts.push(`<circle cx="${60 - 8}" cy="${top + 6}" r="2.6" fill="#c9c9c9"/><circle cx="${60 - 2}" cy="${top + 6}" r="2.4" fill="#e3c25a"/>`);
      break;
    case 'helmet':
      parts.push(`<path d="M${60 - fw - 6} ${top + 18} Q${60 - fw - 4} ${top - 12} 60 ${top - 12} Q${60 + fw + 4} ${top - 12} ${60 + fw + 6} ${top + 18} Z" fill="${gd.id === 'patton' ? '#4b5a3a' : '#556043'}"/>`);
      parts.push(`<path d="M${60 - fw - 7} ${top + 18} H${60 + fw + 7}" stroke="#3a4430" stroke-width="2.4"/>`);
      if (gd.id === 'patton') for (let i = 0; i < 3; i++) parts.push(`<polygon points="${52 + i * 8},${top} ${53.2 + i * 8},${top + 3} ${56 + i * 8},${top + 3} ${53.8 + i * 8},${top + 5} ${54.6 + i * 8},${top + 8} ${52 + i * 8},${top + 6.2} ${49.4 + i * 8},${top + 8} ${50.2 + i * 8},${top + 5} ${48 + i * 8},${top + 3} ${50.8 + i * 8},${top + 3}" fill="#f2f2ee"/>`);
      break;
    case 'flying':
      parts.push(`<path d="M${60 - fw - 3} ${top + 30} Q${60 - fw - 4} ${top - 8} 60 ${top - 8} Q${60 + fw + 4} ${top - 8} ${60 + fw + 3} ${top + 30} L${60 + fw - 1} ${top + 30} L${60 + fw - 1} ${top + 12} Q60 ${top + 6} ${60 - fw + 1} ${top + 12} L${60 - fw + 1} ${top + 30} Z" fill="#6a4a2e"/>`);
      parts.push(`<rect x="${60 - 17}" y="${top + 5}" width="34" height="9" rx="4" fill="#3a3a3a"/><circle cx="${60 - 8}" cy="${top + 9.5}" r="4.2" fill="#9fc6dd" stroke="#555" stroke-width="1.2"/><circle cx="${60 + 8}" cy="${top + 9.5}" r="4.2" fill="#9fc6dd" stroke="#555" stroke-width="1.2"/>`);
      parts.push(`<path d="M40 104 Q60 96 80 104 L80 110 Q60 102 40 110 Z" fill="#f2efe6"/>`);
      break;
    case 'sidecap':
      parts.push(`<path d="M${60 - fw} ${top + 12} L${60 - fw + 4} ${top} L${60 + fw - 2} ${top - 2} L${60 + fw} ${top + 12} Z" fill="${u.cap}"/>`);
      parts.push(badge.replace(/top \+ 11/g, 'top + 6'));
      break;
    case 'ushanka':
      parts.push(`<path d="M${60 - fw - 7} ${top + 28} L${60 - fw - 7} ${top + 6} Q60 ${top - 16} ${60 + fw + 7} ${top + 6} L${60 + fw + 7} ${top + 28} L${60 + fw} ${top + 28} L${60 + fw} ${top + 12} L${60 - fw} ${top + 12} L${60 - fw} ${top + 28} Z" fill="#6a5a44"/>`);
      parts.push(`<rect x="${60 - fw - 4}" y="${top + 4}" width="${2 * fw + 8}" height="9" rx="4" fill="#8a7658"/>`);
      parts.push(badge.replace(/top \+ 11/g, 'top + 2'));
      break;
    case 'hood':
      parts.push(`<path d="M${60 - fw - 9} 110 L${60 - fw - 9} ${top + 4} Q60 ${top - 18} ${60 + fw + 9} ${top + 4} L${60 + fw + 9} 110 L${60 + fw + 1} 100 L${60 + fw + 1} ${top + 12} Q60 ${top + 2} ${60 - fw - 1} ${top + 12} L${60 - fw - 1} 100 Z" fill="#eef0ec"/>`);
      parts.push(`<path d="M4 150 C 10 116, 32 104, 60 102 C 88 104, 110 116, 116 150 Z" fill="#e6e9e4" opacity="0.9"/>`);
      break;
    case 'tanker':
      parts.push(`<path d="M${60 - fw - 5} ${top + 20} Q${60 - fw - 4} ${top - 10} 60 ${top - 10} Q${60 + fw + 4} ${top - 10} ${60 + fw + 5} ${top + 20} Z" fill="${gd.nation === 'SOV' ? '#3a3530' : '#222'}"/>`);
      for (let i = 0; i < 3; i++) parts.push(`<path d="M${60 - 12 + i * 12} ${top - 8} V${top + 14}" stroke="#555" stroke-width="2.6"/>`);
      parts.push(`<ellipse cx="${60 - fw - 3}" cy="${top + 22}" rx="4" ry="6" fill="#111"/><ellipse cx="${60 + fw + 3}" cy="${top + 22}" rx="4" ry="6" fill="#111"/>`);
      break;
    case 'bare': break;
  }
  // frame
  parts.push(`<rect x="1.5" y="1.5" width="117" height="147" rx="6" fill="none" stroke="#e3c25a" stroke-opacity="0.55" stroke-width="3"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150" width="120" height="150">${parts.join('')}</svg>`;
}

const cache = new Map<string, string>();
let custom: Set<string> | null = null;
/** List of user-provided portrait files (public/portraits/manifest.json). */
export async function loadPortraitManifest() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}portraits/manifest.json`);
    if (r.ok) custom = new Set((await r.json()) as string[]);
  } catch { custom = new Set(); }
}
export function portraitUrl(gd: GeneralDef): string {
  if (hasArt('portraits', gd.id)) return artUrl('portraits', gd.id);
  if (custom?.has(gd.id)) return `${import.meta.env.BASE_URL}portraits/${gd.id}.webp`;
  let u = cache.get(gd.id);
  if (!u) { u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(portraitSvg(gd)); cache.set(gd.id, u); }
  return u;
}

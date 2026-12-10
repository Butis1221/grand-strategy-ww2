import type { FlagDef } from '../game/types';
import { NATION_BY_ID } from '../data/nations';

// Simplified period flags drawn as SVG (3:2). Germany is shown with the Balkenkreuz military insignia.
const W = 60, H = 40;

function stripes(colors: string[], vertical: boolean) {
  const n = colors.length;
  return colors.map((c, i) => vertical
    ? `<rect x="${(W / n) * i}" y="0" width="${W / n + 0.5}" height="${H}" fill="${c}"/>`
    : `<rect x="0" y="${(H / n) * i}" width="${W}" height="${H / n + 0.5}" fill="${c}"/>`).join('');
}

function emblem(e: NonNullable<Extract<FlagDef, { type: 'hstripes' }>['emblem']>) {
  if (e.kind === 'crescent') return `<circle cx="25" cy="20" r="10" fill="${e.color}"/><circle cx="28" cy="20" r="8" fill="#d23a3a"/><polygon points="36,20 41,18 39,22 39,17.5 41,22" fill="${e.color}"/>`;
  if (e.kind === 'star') return star(30, 20, 9, e.color);
  if (e.kind === 'circle') return `<circle cx="30" cy="20" r="9" fill="${e.color}"/>`;
  return '';
}
function star(cx: number, cy: number, r: number, fill: string) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.42;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}

const CUSTOM: Record<string, string> = {
  balkenkreuz: `<rect width="60" height="40" fill="#e8e6dc"/><path d="M24 6h12v8h10v12H36v8H24v-8H14V14h10z" fill="#111"/><path d="M26 8h8v8h10v8H34v8h-8v-8H16v-8h10z" fill="#111" stroke="#f4f4f0" stroke-width="2"/>`,
  ussr: `<rect width="60" height="40" fill="#cc2a2a"/>${star(12, 9, 3.2, '#f4c62a')}<path d="M8.5 17.5c2 2.8 5.5 3.2 7.8 1.2M10 14.5l5 5M15.5 13.5l-1.8 1.8" stroke="#f4c62a" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  uk: `<rect width="60" height="40" fill="#1f3a7a"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8202e" stroke-width="3"/><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="12"/><path d="M30 0v40M0 20h60" stroke="#c8202e" stroke-width="7"/>`,
  usa: `<rect width="60" height="40" fill="#fff"/>${Array.from({ length: 7 }, (_, i) => `<rect y="${i * 5.71}" width="60" height="2.86" fill="#b22234"/>`).join('')}<rect width="26" height="20" fill="#3c3b6e"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${3 + (i % 4) * 6.5}" cy="${3.5 + Math.floor(i / 4) * 6}" r="1" fill="#fff"/>`).join('')}`,
  greece: `<rect width="60" height="40" fill="#1f5fb0"/>${Array.from({ length: 4 }, (_, i) => `<rect y="${4.44 + i * 8.88}" width="60" height="4.44" fill="#fff"/>`).join('')}<rect width="22" height="22" fill="#1f5fb0"/><path d="M11 0v22M0 11h22" stroke="#fff" stroke-width="4.4"/>`,
  swiss: `<rect width="60" height="40" fill="#d52b1e"/><path d="M26 10h8v6h6v8h-6v6h-8v-6h-6v-8h6z" fill="#fff"/>`,
};

export function flagSvg(id: string): string {
  const def = NATION_BY_ID[id]?.flag;
  let body = '';
  if (!def) body = `<rect width="60" height="40" fill="#888"/>`;
  else if (def.type === 'custom') body = CUSTOM[def.id] ?? '';
  else if (def.type === 'hstripes') body = stripes(def.colors, false) + (def.emblem ? emblem(def.emblem) : '');
  else if (def.type === 'vstripes') body = stripes(def.colors, true) + (def.emblem ? emblem(def.emblem) : '');
  else if (def.type === 'nordic') {
    body = `<rect width="60" height="40" fill="${def.bg}"/><path d="M22 0v40M0 20h60" stroke="${def.cross}" stroke-width="${def.inner ? 10 : 7}"/>`;
    if (def.inner) body += `<path d="M22 0v40M0 20h60" stroke="${def.inner}" stroke-width="5"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`;
}

const cache = new Map<string, string>();
export function flagUrl(id: string) {
  let u = cache.get(id);
  if (!u) { u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(flagSvg(id)); cache.set(id, u); }
  return u;
}

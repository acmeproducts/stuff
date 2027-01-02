// Creatures as a short string for a link: a version, then packed bytes. Points are 12 bits, which on this table is a
// fiftieth of a finger. The hash never reaches a server. The order of COLORS is part of the format: add to its end.
import { webPage } from '../webpage.js';
import { COLORS, STICKER_NAMES } from '../scenes/doodle.js';

const NAMES = Object.keys(COLORS), VERSION = '2';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOW = -4, SPAN = 9;
const q12 = (v) => Math.round(clamp((v - LOW) / SPAN, 0, 1) * 4095), u12 = (n) => (n / 4095) * SPAN + LOW;
const b64 = (bytes) => btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// Fewer points for the same line (Ramer, Douglas and Peucker): a drawn line has hundreds, a link has room for dozens.
export function simplify(p, eps = 0.007) {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const stack = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = Math.hypot(dx, dy); let far = eps, at = -1;
    for (let i = a + 1; i < b; i++) { const ex = p[i][0] - p[a][0], ey = p[i][1] - p[a][1], d = l < 1e-6 ? Math.hypot(ex, ey) : Math.abs(ex * dy - ey * dx) / l; if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  const out = p.filter((_, i) => keep[i]);
  return (out.length > 200 ? simplify(p, eps * 1.6) : out).map(([x, y]) => [u12(q12(x)), u12(q12(y))]);
}

// A ready-made piece is its place in STICKER_NAMES, counted from 1, then where it is, its size and its turn. Colour 31 is
// the piece's own. Pages from before there were any read such a link as no drawing.
const KIND = ['stroke', 'limb', 'mark', 'sticker', 'thin'], OWN = 31, ROUND = Math.PI * 2;
export function encode(who) {
  const out = [], pair = (a, b) => { const n = (q12(a) << 12) | q12(b); out.push(n >> 16, (n >> 8) & 255, n & 255); };
  for (const { seed, ops } of who) {
    out.push(seed & 255, ops.length);
    for (const o of ops) {
      if (o.sticker) { out.push((3 << 5) | (o.color ? NAMES.indexOf(o.color) : OWN), STICKER_NAMES.indexOf(o.sticker) + 1); pair(...o.at); out.push(Math.max(1, Math.round(clamp(o.size / 2, 0, 1) * 255)), Math.round((o.turn ?? 0) / ROUND * 256) & 255); continue; }
      const k = o.stroke ? 0 : o.limb ? 1 : 2, pts = o.stroke ?? o.limb ?? o.mark.path;
      out.push(((o.thin ? 4 : k) << 5) | Math.max(0, NAMES.indexOf(o.color)), pts.length);
      if (k < 2) for (const [x, y] of pts) pair(x, y);
      else { out.push(Math.round(clamp(o.mark.r / 0.5, 0, 1) * 255), Math.round(clamp(o.mark.depth / 0.25, 0, 1) * 255)); for (const { p, n } of pts) { pair(p[0], p[1]); pair(p[2], 0); out.push(Math.round((n[1] * 0.5 + 0.5) * 255), Math.round((Math.atan2(n[0], n[2]) / (Math.PI * 2) + 0.5) * 255)); } }
    }
  }
  return VERSION + b64(out);
}

// Returns null for anything that is not one of these links, so a mangled one opens the page as usual.
export function decode(text) {
  if (!/^2[\w-]{8,24000}$/.test(text || '')) return null;
  try {
    const b = unb64(text.slice(1)), who = []; let i = 0;
    const next = () => { if (i >= b.length) throw new Error('short'); return b[i++]; };
    const pair = () => { const n = (next() << 16) | (next() << 8) | next(); return [u12(n >> 12), u12(n & 4095)]; };
    while (i < b.length && who.length < 6) {
      const seed = next() || 1, n = next(), ops = [];
      for (let k = 0; k < n; k++) {
        const head = next(), count = next(), kind = KIND[head >> 5], color = NAMES[head & 31];
        if (kind === 'sticker' && STICKER_NAMES[count - 1] && (color || (head & 31) === OWN)) {
          const at = pair(), size = Math.max(1, next()) / 255 * 2, t = next(); ops.push({ sticker: STICKER_NAMES[count - 1], at, size, turn: (t > 127 ? t - 256 : t) / 256 * ROUND, ...(color && { color }) }); continue;
        }
        if (!kind || kind === 'sticker' || !color || !count) return null;
        if (kind !== 'mark') { ops.push({ [kind === 'thin' ? 'stroke' : kind]: Array.from({ length: count }, pair), ...(kind === 'limb' ? {} : { color }), ...(kind === 'thin' && { thin: true }) }); continue; }
        const r = Math.max(0.02, next() / 255 * 0.5), depth = next() / 255 * 0.25;
        ops.push({ mark: { r, depth, path: Array.from({ length: count }, () => { const [x, y] = pair(), [z] = pair(), ny = next() / 255 * 2 - 1, a = (next() / 255 - 0.5) * Math.PI * 2, h = Math.sqrt(Math.max(0, 1 - ny * ny)); return { p: [x, y, z], n: [Math.sin(a) * h, ny, Math.cos(a) * h] }; }) } });
      }
      if (!ops[0]?.stroke || ops[0].stroke.length < 2) return null;
      who.push({ seed, ops });
    }
    return who.length ? who : null;
  } catch { return null; }
}

const people = (who) => {
  const q = (v) => +v.toFixed(3), xy = (p) => JSON.stringify(p.map((a) => a.map(q)));
  const line = (o) => (o.stroke ? `{ stroke: ${xy(o.stroke)}, color: '${o.color}'${o.thin ? ', thin: true' : ''} }` : o.limb ? `{ limb: ${xy(o.limb)} }` : o.sticker ? `{ sticker: '${o.sticker}', at: ${JSON.stringify(o.at.map(q))}, size: ${q(o.size)}, turn: ${q(o.turn ?? 0)}${o.color ? `, color: '${o.color}'` : ''} }`
    : `{ mark: { r: ${q(o.mark.r)}, depth: ${q(o.mark.depth)}, path: ${JSON.stringify(o.mark.path.map(({ p, n }) => ({ p: p.map(q), n: n.map(q) })))} } }`);
  return who.map((w) => `    { seed: ${w.seed}, ops: [\n${w.ops.map((o) => `      ${line(o)},`).join('\n')}\n    ] },`).join('\n');
};

// The same creatures as a page: on the paper, or in the set they were put in.
export const pageCode = (who, file, options = '') => webPage({ shape: '1 / 1',
  imports: `import { ${file ? 'starring' : 'drawing'} } from 'claymation/doodle';${file ? `\nimport * as set from 'claymation/scenes/${file}.js';` : ''}`,
  body: `// Drawn on https://fournarin.github.io/claymation/\nconst who = [\n${people(who)}\n];`, scene: file ? `starring(set, { who${options} })` : `drawing({ who${options} })` });

// The scene file for these creatures: the same thing the page plays, for npx claymation or a page of your own.
export function sceneCode(who) {
  return `// Drawn on https://fournarin.github.io/claymation/
//   npm install claymation three@0.162.0
//   npx claymation creature.js --mp4
import { drawing } from 'claymation/doodle';

export const { meta, build } = drawing({
  who: [
${people(who)}
  ],
});
`;
}

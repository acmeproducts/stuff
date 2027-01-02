// The front page: draw a line on the paper and it swells into clay. A finger that starts on paper draws; one that
// starts on clay presses it, and if it is dragged off the edge it pulls a limb out.
// What the creatures do moves on twos. What the hand does (the crayon line, a press) shows at once.
import * as THREE from 'three';
import { mountStage } from '../stage/stage.js';
import * as kit from '../lib/index.js';
import { COLORS, SET, view, perform, fall, aloft, bob } from '../scenes/doodle.js';
import { encode, decode, simplify, sceneCode } from './recipe.js';
import { mend, colourIn, blob } from './mend.js';
import { SKETCHES } from './sketches.js';
import { stickerBox } from './stickers.js';
import { saves } from './saves.js';
import { toy, read, CAN } from './toys.js';
import { thup, plop, squeak, soundOn, setSound } from './sound.js';

const $ = (s) => document.querySelector(s), doc = document.documentElement;
const table = $('#table'), canvas = $('#set'), ink = $('#ink'), pen = ink.getContext('2d'), lumps = $('#lumps');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const css = (c) => '#' + COLORS[c].toString(16).padStart(6, '0');
const { hypot, max, min, round } = Math;
const MOST = 7, MOST_OPS = 30;

// ---- the set: paper, a lamp and a row of clay to dip a finger in
let tall = 3.3;                                     // how much of the table is in view; grows when it fills up
let live = null, color = 'tomato', chosen = false, picked = false;
const beings = [], moves = [];
const set = {
  meta: { seconds: 0, loop: false, still: 0, ...SET },
  build(ctx) {
    const { scene, camera, aspect } = ctx; view(kit, camera, aspect, tall);
    const palette = Object.keys(COLORS).slice(0, 8).map((name, i) => {
      const f = kit.handmade((x, y, z) => hypot(x, (y - 0.1) * 1.35, z) - 0.12, { seed: i + 2, size: 0.16, amount: 0.02 });
      const m = new THREE.Mesh(kit.sculpt(f, [-0.17, 0, -0.17, 0.17, 0.24, 0.17], { detail: 70 }), kit.clay(COLORS[name], { hand: 1, scale: 7, vertexColors: true, boil: 0, shine: 0.45, grip: 0.3, offset: i * 3.1 }));
      m.rotation.y = i * 2.1; m.castShadow = m.receiveShadow = true; scene.add(m); return { name, m };
    });
    live = { ctx, palette, update() { for (const m of [...moves]) if (m.next().done) moves.splice(moves.indexOf(m), 1); for (const b of [...beings]) { if (b === hand?.held) continue; b.script && b.script.next().done && (b.script = null); if (!b.gone) b.life.step(); } layPalette(); }, resize(a) { view(kit, camera, a, tall); size(); layPalette(); } };
    return live;
  },
};
const stage = await mountStage({ scene: set, canvas, maxPixels: 3.6e6 }).catch((e) => {
  window.noClay(/webgl/i.test(e.message) ? 'This browser has WebGL turned off. The films below still play.' : 'Something went wrong. Reload to try again.');
  throw e;
});
const refresh = () => { stage.renderer.shadowMap.needsUpdate = true; stage.redraw(); };

// ---- between the screen and the paper, which stands at z = 0
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), SHEET = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), TABLE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v3 = new THREE.Vector3();
const aim = (e) => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(ndc, stage.camera); };
const onSheet = (e) => { aim(e); const p = ray.ray.intersectPlane(SHEET, v3); return [p.x, p.y]; };
const toScreen = (x, y) => { v3.set(x, y, 0).project(stage.camera); return [(v3.x + 1) / 2 * canvas.clientWidth, (1 - v3.y) / 2 * canvas.clientHeight]; };
const unit = () => { const a = toScreen(0, 0), b = toScreen(0, 1); return a[1] - b[1]; };           // pixels in one world unit

// The clay sits where the page puts its buttons, so the layout is CSS and the clay is clay.
function layPalette() {
  const r = canvas.getBoundingClientRect();
  live.palette.forEach(({ name, m }, i) => {
    const b = lumps.children[i]; if (!b) return; const q = b.getBoundingClientRect(), on = name === color;
    aim({ clientX: q.left + q.width / 2, clientY: q.top + q.height * 0.72 }); const p = ray.ray.intersectPlane(TABLE, v3); if (!p) return;
    const k = (q.width / r.height) * 1.02 * p.distanceTo(stage.camera.position) * 2 * Math.tan(stage.camera.fov * Math.PI / 360) / 0.3;
    m.position.copy(p); m.position.y -= k * 0.05; m.scale.set(k * (on ? 1.16 : 1), k * (on ? 0.62 : 1), k * (on ? 1.16 : 1));
  });
}

// ---- the crayon. The line in progress is drawn on a sheet of its own over the clay, so it keeps up with the hand.
let grains = {};
// Setting a canvas's size empties it, so what is on the paper is drawn again: a phone's address bar slides away, or
// the stage lowers its quality, in the middle of somebody's line.
function size() { const k = min(devicePixelRatio || 1, 2); ink.width = canvas.clientWidth * k; ink.height = canvas.clientHeight * k; pen.setTransform(k, 0, 0, k, 0, 0); grains = {}; paint(); }
function grain(name) {
  if (grains[name]) return grains[name];
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), im = g.createImageData(160, 160), n = COLORS[name];
  for (let i = 0; i < im.data.length; i += 4) { im.data[i] = n >> 16; im.data[i + 1] = (n >> 8) & 255; im.data[i + 2] = n & 255; im.data[i + 3] = Math.random() < 0.16 ? 90 : 215 + Math.random() * 40; }
  g.putImageData(im, 0, 0); return (grains[name] = pen.createPattern(c, 'repeat'));
}
// Lines wait here, { points, color, upTo, fill }, until the clay has taken their place.
const inked = new Set();
function paint() { pen.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight); for (const l of inked) crayonLine(l); }
function crayonLine({ points, color: name, upTo = points.length, fill = 0 }) {
  if (points.length < 2) return;
  pen.strokeStyle = pen.fillStyle = grain(name); pen.lineWidth = unit() * 0.075; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath();
  points.slice(0, upTo).forEach(([x, y], i, a) => { const [sx, sy] = toScreen(x, y); if (!i) return pen.moveTo(sx, sy); const [nx, ny] = i < a.length - 1 ? toScreen(...a[i + 1]) : [sx, sy]; pen.quadraticCurveTo(sx, sy, (sx + nx) / 2, (sy + ny) / 2); });
  if (fill) { pen.globalAlpha = fill; pen.fill(); pen.globalAlpha = 1; }
  pen.stroke();
}
// Ink is only waiting for its clay: once nobody is on the way to replace it, it goes.
const dry = () => { let n = inked.size; for (const l of inked) if (l.of && (l.of.gone || !l.of.script)) inked.delete(l); if (inked.size < n) paint(); };
const wipe = (lines = []) => { if (!lines.length) $('#sketch')?.remove(); for (const l of lines) inked.delete(l); paint(); };

// ---- creatures
const local = (b, [x, y]) => [x - b.d.origin[0] - b.life.at[0], y - b.life.at[1] + b.d.foot];
function* until(b) { while (b.life.busy) yield; }
function* arrive(b, from, lines) {
  b.d.group.visible = true; b.life.at[1] = from; b.life.play('born'); yield; wipe(lines); yield* until(b); yield* land(b, from);
}
function* land(b, from) {
  b.hangs = true; while (!rested()) yield; b.hangs = false;                                                                   // it hangs where it was drawn until the hand is done with it
  const cat = beings.find((q) => q.guest); if (cat && beings.length > 2 && canvas.clientWidth < canvas.clientHeight) moves.push(goHome(cat));      // a phone's table is small, and it is theirs now
  makeRoom(b, extent(b));
  if (b.up) { b.life.play('look'); yield* until(b); b.landed = performance.now(); return; }          // a sun stays in the sky
  if (from > 0.02) { b.life.freeze({ squash: 1.08, sway: 0.6, look: [0, -0.6], mouth: 'oh' }); for (const y of fall(from)) { b.life.at[1] = y; yield; } b.life.hold = null; }
  thup(0.8); b.life.play('drop'); yield* until(b); b.landed = performance.now(); if (beings.length > 1) b.life.play('look', { mirror: b.d.origin[0] > 0 }); else b.life.play('wave');
}
function* settle(b, piece, from, lines) {               // new clay stuck on: it swells, and new legs push the body up
  for (const k of [0.15, 0.7, 1.35, 0.92, 1]) { if (piece) piece.pop = k; b.life.at[1] = b.up + from * max(0, 1 - k); yield; if (k === 0.15) wipe(lines); }
  b.life.at[1] = b.up; b.life.hold = null; b.life.play('giggle'); yield* until(b);
}
const anySeed = () => 1 + Math.floor(Math.random() * 250);
function birth(ops, { seed = anySeed(), quick = false, lines, made } = {}) {
  if (beings.length >= MOST) moves.push(goHome(beings.find((q) => q.guest) ?? beings[0]));
  const d = made ?? kit.doodle([], { seed }), b = { d, seed, ops: [], life: kit.alive(d, { seed, calm: calm.matches }) };
  for (const o of ops) { if (!made) { const s = perform(d, o); if (o.sticker) s.op = o; } b.ops.push(o); }
  const low = max(0, min(...ops[0].stroke.map((p) => p[1])) + d.foot);
  b.low = low; b.up = aloft(ops, d); stage.scene.add(d.group); beings.push(b);
  if (quick || calm.matches) { b.life.at[1] = b.up; wipe(lines); d.pose(); } else { for (const l of lines ?? []) l.of = b; d.group.visible = false; b.life.at[1] = low; b.script = arrive(b, low, lines); }   // not before its first pose
  return b;
}
// The cat that was here first makes room for a drawing of yours.
function* goHome(b) {
  if (b.gone) return;                                       // two landings at once may both have sent it
  beings.splice(beings.indexOf(b), 1); b.gone = true; b.script = null; const way = b.d.origin[0] < 0 ? -1 : 1, end = half() + b.d.width;
  for (let i = 1; Math.abs(b.d.origin[0]) < end && i < 60; i++) { b.d.origin[0] += way * 0.24; b.life.freeze({ look: [way, 0], bend: way * 0.12 }); b.life.at[1] = 0.14 * Math.abs(Math.sin(i * 0.9)); b.life.step(); yield; }
  b.d.dispose();
}
// Nothing on the table moves by itself while somebody is still drawing: the next line would land beside its place.
const rested = () => !hand && !sheet.length && performance.now() - lifted > (pace > 1200 ? 7000 : 4200);
function leave(b) { b.gone = true; dry(); b.d.dispose(); beings.splice(beings.indexOf(b), 1); }

// Somebody who draws slowly is not finished yet. A creature that is just getting up holds still for a line begun close
// by, and if the line belongs to it, it goes back on the paper as the drawing it was and the line goes on with it.
const beside = (lines, [x, y]) => { const [x0, y0, x1, y1] = spanOf(lines.flatMap((l) => l.points)), m = 0.6 * max(x1 - x0, y1 - y0); return x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m; };
const waiting = (p) => beings.findLast((b) => {
  if (!b.fresh || b.landed < performance.now() - 9000) return false; const stands = asItStands(b), far = hypot(b.d.origin[0] - b.born[0], b.life.at[1] - b.born[1]) > 0.05;
  if (far && beside(b.fresh, p) && !stands.some((l) => near(l, { points: [p] }))) {                 // it has come down while they were thinking: back up it goes, to where the rest is being drawn
    b.d.origin[0] = b.born[0]; b.life.at[1] = b.born[1]; b.life.hold = null; b.landed = undefined; b.script = land(b, b.born[1]); b.d.pose(); refresh(); return true;
  }
  return !b.landed && beside(stands, p);
});
const asItStands = (b) => { const dx = b.d.origin[0] - b.born[0], dy = b.life.at[1] - b.born[1]; return b.fresh.map((l) => ({ ...l, points: l.points.map(([x, y]) => [x + dx, y + dy]) })); };
function backToPaper(b, line) {
  const lines = asItStands(b); if (![...lines, ...mend(lines)].some((l) => near(l, line))) return;
  pace = 1900; sheet.push(...lines); for (const l of lines) { l.fill = l.closed ? 0.85 : 0; inked.add(l); } history = history.filter((h) => h.b !== b); leave(b); if (now) { states.length = now--; }
}

// Whose is this line? A creature's, if it is no bigger than the creature and one of its ends is in the clay or almost
// touches it (then it is joined up). Anything else is somebody new, even drawn right across a creature. The cat that
// was here first is a guest: nothing gets stuck to it unless you have touched it. Returns [creature, points].
const solidAt = (b, p) => { const [x, y] = local(b, p); return b.d.pieces.some((q) => (q.surface ? q.surface(x, y) > 0 : q.path?.some((c) => hypot(c[0] - x, c[1] - y) < q.r * 1.6))) || b.d.pulls.some((q) => q.path.some((c) => hypot(c[0] - x, c[1] - y) < q.r)); };
const spanOf = (points) => { const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]); return [min(...xs), min(...ys), max(...xs), max(...ys)]; };
const sizeOf = (points) => { const [x0, y0, x1, y1] = spanOf(points); return max(x1 - x0, y1 - y0); };
function ownerOf(points, name = null) {
  let best = null, most = 0;
  for (const b of beings) {
    const mine = b === history.at(-1)?.b && began - lifted < 9000;                  // the one still being worked on: a big line that touches it belongs to it
    if (b.guest || sizeOf(points) > (mine ? 1.5 : 0.75) * max(b.d.width, b.d.height)) continue;
    const on = points.filter((p) => solidAt(b, p)).length / points.length, ends = [0, points.length - 1];
    let joined = points, touch = on > 0.6 || ends.some((i) => solidAt(b, points[i])) || (mine && on > 0 && on < 0.6);
    const other = name && chosen && name !== b.ops[0].color && kit.isClosed(points);           // a whole shape in another colour, beside it: somebody new
    if (!touch && !on && !other) for (const end of ends) for (const reach of mine ? [0.06, 0.12, 0.19, 0.28, 0.38] : [0.06, 0.12, 0.19]) for (let k = 0; k < 12 && !touch; k++) {
      const p = [points[end][0] + reach * Math.cos(k * 0.5236), points[end][1] + reach * Math.sin(k * 0.5236)];
      if (solidAt(b, p)) { touch = true; if (!kit.isClosed(points)) joined = end ? [...points, p] : [p, ...points]; }
    }
    if (touch && on + 0.01 > most) { most = on + 0.01; best = [b, joined]; }
  }
  return best;
}

// A drawing is often several lines: a head, then a body, then arms. They stay crayon until the hand has rested for a
// moment, filling in meanwhile, and lines that meet become one creature.
// How long is learned from the hand itself: a child takes longer between two lines than somebody who draws for a living.
const sheet = []; let resting = 0, filling = 0, pace = 800, lifted = 0, began = 0;
const toLine = ([x, y], line) => line.reduce((d, [bx, by], i) => { if (!i) return d; const [ax, ay] = line[i - 1], ex = bx - ax, ey = by - ay, t = min(1, max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return min(d, hypot(x - ax - ex * t, y - ay - ey * t)); }, Infinity);
const cross = (p, q, a, b) => { const side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return side(p, q, a) * side(p, q, b) < 0 && side(a, b, p) * side(a, b, q) < 0; };
// Two whole shapes in different colours are two creatures unless they touch: a family stands close together.
const reach = (a, b) => (a.closed && b.closed && a.color !== b.color ? 0.06 : 0.15);
const near = (a, b) => a.points.some((p) => toLine(p, b.points) < reach(a, b)) || b.points.some((p) => toLine(p, a.points) < reach(a, b)) || holds(a, b) || holds(b, a)
  || a.points.some((q, i) => i && b.points.some((v, k) => k && cross(a.points[i - 1], q, b.points[k - 1], v)));
const holds = (a, b) => { if (!a.closed) return false; const [x0, y0, x1, y1] = spanOf(a.points), [u0, v0, u1, v1] = spanOf(b.points); return u0 > x0 && u1 < x1 && v0 > y0 && v1 < y1; };
function rest() {
  clearTimeout(resting); clearInterval(filling); if (!sheet.length) return;
  const from = performance.now(); if (!calm.matches) filling = setInterval(() => { const k = min(1, (performance.now() - from) / pace); for (const l of sheet) if (l.closed) l.fill = k * 0.85; paint(); }, 83);
  resting = setTimeout(rise, pace);
}
const busyDrawing = () => { clearTimeout(resting); clearInterval(filling); };
// Sculpting a drawing of many pieces takes up to a second, and the page would stand still for it. So the clay is made
// a piece or two at a time, out of sight, while the crayon lines still lie on the paper.
const rising = [];                                  // { lines, ops, d, i, done }
function sculptOn(budget = Infinity) {
  const from = performance.now();
  while (rising.length) { const job = rising[0]; if (job.i < job.ops.length) perform(job.d, job.ops[job.i++]); else { rising.shift(); job.done(); } if (performance.now() - from > budget) return; }
}
// Somebody draws on, or takes it back, before it is up: then it never was more than a drawing.
function lieDown() { for (const { lines, d } of rising.splice(0)) { d.dispose(); sheet.push(...lines); } }
function rise() {
  busyDrawing(); const left = sheet.splice(0), order = [...left], groups = [];
  while (left.length) { const g = [left.shift()]; for (let i = 0; i < g.length; i++) for (let k = left.length - 1; k >= 0; k--) if (near(g[i], left[k])) g.push(...left.splice(k, 1)); groups.push(g); }
  // Eyes in a face of four lines: no one line holds them, but what the lines make together does.
  for (const g of [...groups]) for (const whole of groups.includes(g) && g.length > 1 ? mend(colourIn(g)).filter((l) => l.closed && !g.includes(l)) : [])
    for (const o of groups.filter((q) => q !== g && q.every((l) => holds(whole, l)))) g.push(...groups.splice(groups.indexOf(o), 1)[0]);
  // The dot of an i belongs to the stroke right under it, however high it was put.
  for (const g of [...groups]) {
    const [x0, y0, x1, y1] = spanOf(g.flatMap((l) => l.points)), mid = (x0 + x1) / 2; if (g.length > 1 || max(x1 - x0, y1 - y0) > 0.28) continue;
    const under = groups.find((o) => { if (o === g || o[0].color !== g[0].color) return false; const [a, b, c, d] = spanOf(o.flatMap((l) => l.points)); return mid > a - 0.08 && mid < c + 0.08 && c - a < d - b && d < y0 && y0 - d < (d - b) * 0.8; });
    if (under) { under.push(...g); groups.splice(groups.indexOf(g), 1); }
  }
  for (const g of groups) {
    g.sort((a, b) => order.indexOf(a) - order.indexOf(b));                      // what was drawn last lies on top
    if (beings.length + rising.length < MOST || beings.some((b) => b.guest)) { raise(g); continue; }
    wipe(g); note('Seven fit on the table. Undo one, or start a clean sheet.');            // nobody who is already here has to go for it
  }
}
const contrast = (name) => (name === 'liquorice' ? 'bone' : 'liquorice');
// Hair comes down round a face, where a head only stands on its body.
const wraps = (t, l) => { const [a, b, c, d] = spanOf(t.points), [x0, y0, x1, y1] = spanOf(l.points); return d > y1 && min(d, y1) - max(b, y0) > (d - b) * 0.3 && min(c, x1) - max(a, x0) > (x1 - x0) * 0.6; };
const hollow = ({ points: p }) => { const [a, b, c, d] = spanOf(p); return Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2 < (c - a) * (d - b) * 0.5; };
// The body, which gets the face: the one under a head of hair, else the middle of a flower, else the highest of the big closed shapes, else the longest line.
function raise(all) {
  const lines = mend(colourIn(all), contrast), closed = lines.filter((l) => l.closed), biggest = max(0, ...closed.map((l) => sizeOf(l.points))), heads = closed.filter((l) => sizeOf(l.points) > biggest * 0.45 && !closed.some((o) => o !== l && holds(o, l)));
  const top = (l) => spanOf(l.points)[3], bulk = heads.reduce((a, l) => (!a || sizeOf(l.points) > sizeOf(a.points) ? l : a), null), [, low, , high] = bulk ? spanOf(bulk.points) : [];
  const above = (l) => l === bulk || (spanOf(l.points)[1] + top(l)) / 2 > low + (high - low) * 0.78;       // a fish's tail is as high as the fish, but it is no head
  const middle = heads.find((l) => closed.filter((o) => o !== l && near(o, l)).length > 3), hairy = heads.find((l) => heads.some((t) => t !== l && wraps(t, l) && !lines.some((o) => holds(t, o)) && (hollow(t) || lines.some((o) => holds(l, o))))), body = hairy ?? middle ?? (heads.length ? heads.filter(above).reduce((a, l) => (top(l) > top(a) ? l : a)) : lines.reduce((a, l) => (sizeOf(l.points) > sizeOf(a.points) ? l : a)));
  // A black ring on coloured clay with something black in it is an outline: a muzzle and its mouth, an eye and its pupil.
  for (const l of closed) if (l.color === 'liquorice' && lines.some((o) => o !== l && o.color === l.color && holds(l, o)) && closed.some((o) => o !== l && o.color !== l.color && holds(o, l))) l.color = 'bone';
  // A mark in the colour of the clay it is on would not show, so it is pressed on in black, or bone on black.
  for (const l of lines) { const on = !l.limb && lines.find((o) => o !== l && o.color === l.color && holds(o, l)); if (on) l.color = contrast(on.color); }
  const [x0, y0, x1] = spanOf(body.points), o = [(x0 + x1) / 2, y0], order = [body, ...lines.filter((l) => l !== body).sort((a, b) => lines.indexOf(a) - lines.indexOf(b))];
  const drawnAs = all.map((l) => ({ ...l })), seed = anySeed(), ops = order.map((l) => ({ stroke: l === body ? l.points : l.points.map(([x, y]) => [x - o[0], y - o[1]]), color: l.color }));
  rising.push({ lines: all, ops, d: kit.doodle([], { seed }), i: 0, done() { stand(birth(ops, { seed, lines: all, made: this.d }), drawnAs); } }); if (calm.matches) sculptOn();
}
function stand(made, drawnAs) {
  if (!made.script) makeRoom(made, extent(made)); picked = false; history.push({ b: made, made: true }); for (let i = 1; i < made.ops.length; i++) history.push({ b: made }); made.fresh = !calm.matches && drawnAs; made.born = [made.d.origin[0], made.low]; pace = max(800, pace * 0.8); plop(); store();
  if (!chosen) { const names = Object.keys(COLORS); choose(names[(names.indexOf(color) + 1 + Math.floor(Math.random() * 5)) % 6], true); }
}

// Nobody stands inside anybody else: whoever is in the way of a new shape hops along, and the camera steps back if the
// table has filled up.
const extent = (b) => [b.d.origin[0] + b.d.left, b.d.origin[0] + b.d.right];
function* shuffle(b, dx) {
  const from = b.d.origin[0], stroke = b.ops[0].stroke; b.ops[0] = { ...b.ops[0], stroke: stroke.map(([x, y]) => [x + dx, y]) };
  const n = calm.matches ? 1 : min(8, 3 + round(Math.abs(dx) * 4)); for (let i = 1; i <= n; i++) { b.d.origin[0] = from + dx * i / n; b.life.at[1] = b.up + (i < n && !b.up ? 0.12 * Math.abs(Math.sin(i / n * Math.PI * 2)) : 0); yield; }
}
function makeRoom(who, [x0, x1]) {
  if (who.up) { crowded = true; return; }                                                    // there is room for everybody under a sun
  const gap = 0.12, mid = (x0 + x1) / 2, rest = beings.filter((b) => b !== who && !b.up).map((b) => ({ b, e: extent(b) })); let lo = x0, hi = x1;
  const left = rest.filter(({ e }) => (e[0] + e[1]) / 2 <= mid).sort((p, q) => q.e[1] - p.e[1]), right = rest.filter(({ e }) => (e[0] + e[1]) / 2 > mid).sort((p, q) => p.e[0] - q.e[0]);
  for (const { b, e } of left) { const dx = min(0, lo - gap - e[1]); if (dx) moves.push(shuffle(b, dx)); lo = e[0] + dx; }
  for (const { b, e } of right) { const dx = max(0, hi + gap - e[0]); if (dx) moves.push(shuffle(b, dx)); hi = e[1] + dx; }
  crowded = true;
}
const half = () => { const box = canvas.getBoundingClientRect(); return -onSheet({ clientX: box.left, clientY: box.top + box.height / 2 })[0]; };
function* dolly(to) { const from = tall, n = calm.matches ? 1 : 6; for (let i = 1; i <= n; i++) { while (!rested() && !calm.matches) yield; tall = from + (to - from) * (1 - (1 - i / n) ** 2); view(kit, stage.camera, canvas.clientWidth / canvas.clientHeight, tall); yield; } }
const headroom = () => max(0, ...beings.map((b) => (b.up ? (b.up + b.d.height) / 0.92 : b.d.height / 0.68)));                      // the tallest one's head stays under the page's header
function stepBack(need) { const to = min(9, max(3.3, headroom(), tall * need / half())); if (Math.abs(to - tall) > 0.12) moves.push(dolly(to)); }

// A second leg ends where the first one does, so that nobody is left standing on one.
const level = (path, d, foot = d.foot) => {
  const low = path.at(-1)[1], top = path[0][1], legs = d.pulls.some((q) => q.path.at(-1)[1] < d.body.bounds[1]) || d.pieces.some((q) => q !== d.body && q.path && q.bounds[1] < d.body.bounds[1]);
  if (!legs || low > d.body.bounds[1] || top - low < 0.05 || Math.abs(low - foot) > 0.6 * (top - foot)) return path;
  const k = (top - foot - 0.07) / (top - low); return path.map(([x, y]) => [x, top - (top - y) * k]);
};

let history = [];                                   // for Undo: { b, made } newest last
let crowded = false;                                // the camera has to look again whether everybody is in the picture
const fit = () => { crowded = true; };
addEventListener('resize', () => setTimeout(fit, 500));                 // a phone turned on its side still shows everybody
const seeAll = () => { crowded = false; if (beings.length) stepBack(max(...beings.map((b) => max(...extent(b).map(Math.abs)))) + 0.15); };
function did(b, op) { b.fresh = null; b.ops.push(op); history.push({ b }); fit(); store(); }
// Two things too far from each other to be one drawing: the first need not wait for the second.
const apart = (a, b) => { const p = spanOf(a.points), q = spanOf(b.points), big = max(sizeOf(a.points), sizeOf(b.points)); return big > 0.3 && hypot(max(0, p[0] - q[2], q[0] - p[2]), max(0, p[1] - q[3], q[1] - p[3])) > 0.9 * big; };
function drawn(raw, name = color, on = null, held = null) {
  const line = simplify(raw); if (held?.fresh) backToPaper(held, { points: line, closed: kit.isClosed(line), color: name });
  const own = sheet.length ? null : on ? [on, line] : ownerOf(line, name), b = own?.[0]; if (b && !chosen) name = b.ops[0].color; if (b && name === b.ops[0].color && line.every((p) => solidAt(b, p))) name = contrast(name);
  if (b && b.ops.length < MOST_OPS) {
    const op = { stroke: simplify((line.every((p) => solidAt(b, p)) ? blob({ points: line, closed: false }).points : own[1]).map((p) => local(b, p))), color: name }, ink = { points: line, color: name, of: b }, foot = b.d.foot, piece = perform(b.d, op); inked.add(ink); paint();
    piece.pop = 0.05; did(b, op); b.life.freeze({ look: [0, -0.4], sway: 0 }); b.script = settle(b, piece, b.d.foot - foot, [ink]); plop(); return;
  }
  const l = { points: line, color: name, closed: kit.isClosed(line) }; if (sheet.length && sheet.every((o) => apart(o, l))) rise(); sheet.push(l); inked.add(l); paint();
  if (sheet.length >= 24) rise(); else rest();
}

// ---- the hand
const EYES = new THREE.Vector3();
let hand = null, pointer = null, seenPointer = 0;
const things = () => beings.flatMap((b) => [...b.d.pieces.map((p) => p.mesh), ...b.d.eyes.map((e) => e.group), ...b.d.stuck.flatMap((s) => s.lumps.map((l) => l.mesh))]);
function touched(e) {
  aim(e); const hit = ray.intersectObjects(things(), true)[0]; if (!hit) return null;
  let stuck; const b = beings.find((q) => { let o = hit.object; while (o) { stuck ??= o.userData.stuck; if (o === q.d.group) return true; o = o.parent; } return false; });
  return { ...hit, b, piece: hit.object.userData.piece, stuck };
}
// The same spot on the clay at rest, before it was bent into this pose: marks belong to the clay, not to the pose.
function atRest({ face, piece, point, object }) {
  const g = object.geometry.attributes, w = new THREE.Vector3(), at = object.worldToLocal(point.clone()), P = [face.a, face.b, face.c].map((i) => new THREE.Vector3().fromBufferAttribute(g.position, i));
  THREE.Triangle.getBarycoord(at, ...P, w); const mix = (arr) => [0, 1, 2].map((k) => arr[face.a * 3 + k] * w.x + arr[face.b * 3 + k] * w.y + arr[face.c * 3 + k] * w.z);
  const n = mix(piece.baseN), l = hypot(...n) || 1; return { p: mix(piece.base).map((v) => +v.toFixed(3)), n: n.map((v) => +(v / l).toFixed(3)) };
}
// A thumb on an old print presses over it: prints do not add up to a hole.
function smooth(b, { r, path: [{ p }] }) {
  for (const op of b.ops.filter((o) => o.mark && hypot(...o.mark.path[0].p.map((v, k) => v - p[k])) < r * 1.7)) {
    const same = (m) => m?.path === op.mark.path, at = b.d.marks.findIndex(same); if (at < 0) continue;
    b.d.marks.splice(at, 1); b.d.done.splice(b.d.done.findIndex((o) => same(o.mark)), 1); b.ops.splice(b.ops.indexOf(op), 1); history.splice(history.findLastIndex((q) => q.b === b && !q.made && !q.back), 1);
  }
}
function poke(e, h) {
  const { b } = h, size = max(b.d.width, b.d.height), r = min(0.17, 0.07 + size * 0.07);
  const mark = { r, depth: r * 0.32, path: [atRest(h)], most: min(r * 0.55, size * 0.09) }; b.script = null; b.life.at[1] = b.up; smooth(b, mark);
  const [dx, dy] = [h.point.x - b.d.group.position.x, h.point.y / (b.d.height || 1)];
  b.life.freeze({ squash: 0.965, bend: -Math.sign(dx || 1) * 0.05 * min(1, dy + 0.3), shut: dy > 0.5 ? 0.5 : 0.2, mouth: 'oh', sway: 0 });
  b.d.mark(mark); hand = { kind: 'press', b, mark, id: e.pointerId, age: 0, foot: b.d.foot, points: picked && color !== b.ops[0].color ? [onSheet(e)] : null }; thup(); navigator.vibrate?.(9); b.life.step(); refresh();
}
function press(e, moves) {
  const { b, mark, points } = hand; let out = null;
  if (points) {                                                                    // another colour was picked up: a line is a stripe to stick on, not a dent
    for (const m of moves) points.push(onSheet(m)); if (sizeOf(points) < 0.07) return;
    b.d.undo(); b.life.freeze({ sway: 0, squash: 1 }); hand = { kind: 'draw', id: hand.id, points, color, on: b }; inked.add(hand); return paint();
  }
  for (const m of moves) {
    const h = touched(m); if (!h?.piece || h.b !== b) { out = m; break; }
    const spot = atRest(h), last = mark.path.at(-1).p; if (hypot(...spot.p.map((v, k) => v - last[k])) > mark.r * 0.4 && mark.path.length < 60) { mark.path.push(spot); hand.dirty = true; }
  }
  if (!out) return;
  // off the edge: this was never a dent, it is a handful of clay being pulled
  b.d.undo(); const a = mark.path[0].p, z = mark.path.at(-1).p;
  Object.assign(hand, { kind: 'pull', path: mark.path.length > 1 && hypot(a[0] - z[0], a[1] - z[1]) > 0.12 ? [[(a[0] + z[0]) / 2, (a[1] + z[1]) / 2], [z[0], z[1]]] : [[a[0] * 0.8, a[1]], [a[0], a[1]]] });
  squeak(); pull(moves.slice(moves.indexOf(out)));
}
function pull(moves) {
  const { b, path } = hand, most = max(b.d.width, b.d.height, 0.6) * 1.8;
  for (const m of moves) { const [px, py] = onSheet(m), p = [px - b.d.origin[0] - b.life.at[0], py - b.life.at[1] + hand.foot], l = path.at(-1);   // from where it stood: a growing leg lifts it
    if (hypot(p[0] - l[0], p[1] - l[1]) > 0.045 && (hand.length ?? 0) < most) { hand.length = (hand.length ?? 0) + hypot(p[0] - l[0], p[1] - l[1]); path.push(p); hand.dirty = true; } }
  const [x] = path.at(-1); b.life.hold = { squash: 1 + min(0.1, (hand.length ?? 0) * 0.05), bend: Math.sign(x) * min(0.14, (hand.length ?? 0) * 0.09), look: [Math.sign(x) * 0.9, 0.2], mouth: 'oh', shut: 0, sway: 0 };
}
// Clay fills out again when the finger has gone, and keeps a little of the dent.
function* ease(b, mark, to) { for (let i = 0; i < 9 && !b.gone; i++) { mark.depth += (to - mark.depth) * 0.36; if (i === 8) mark.depth = to; b.d.remark(); yield; } }
// Once per pose while a hand is on the clay: work the clay itself, which costs too much to do for every move.
const work = () => {
  if (!hand || hand.kind === 'draw') return; if (hand.kind === 'sticker') return box.work(hand);
  const { b, mark } = hand;
  if (hand.kind === 'press') { 
    hand.age++; const d = min(mark.most, mark.r * (0.32 + hand.age * 0.03)); if (d !== mark.depth || hand.dirty) { mark.depth = d; b.d.remark(); }
    const k = min(1, hand.age / 18); Object.assign(b.life.hold, { squash: 0.965 - 0.2 * k, sway: k * 0.5 * (hand.age % 2 ? 1 : -1), shut: max(b.life.hold.shut, k * 0.8) });   // held down it sinks, and strains
    if (k > 0.5) b.life.hold.bend = (hand.age % 2 ? 0.03 : -0.03) * k;
  }
  else if (hand.dirty) b.d.pull(simplify(hand.path, 0.012));
  hand.dirty = false;
};
// Once everybody has turned to look, the table is not drawn again until the line is done: the graphics card is then
// free for the crayon, which has to keep up with the hand.
let held = false;
const moving = (b) => b.script && !b.hangs;
const letGo = () => { if (held) { held = false; run(); } };
const step = live.update; live.update = (...a) => { sculptOn(40); box.follow(); if (crowded && !moves.length && (rested() || calm.matches)) seeAll(); work(); for (const b of beings) if (b.up && !b.script && !calm.matches) b.life.at[1] = bob(b.up, floats++ / beings.length); dry(); look(); company(); step(...a); if (hand?.kind === 'draw' && !moves.length && !beings.some(moving)) { held = true; stage.pause(); } };

// Left alone together they do things to each other: one starts, and the other answers a beat later.
let quiet = 40, turn = 0, floats = 0;
const DUETS = [
  function* copycat(a, b, toB) { const act = a.d.pulls.length ? 'wave' : 'hop'; yield* glance(a, b, toB); for (let i = 0; i < 2; i++) { a.life.play(act, { mirror: toB < 0 }); yield* beats(7); b.life.play(act, { mirror: toB > 0 }); yield* beats(9); } },
  function* push(a, b, toB) { a.life.play('shove', { mirror: toB < 0 }); yield* beats(3); b.life.play('topple', { mirror: toB < 0 }); yield* beats(24); b.life.play('huff'); yield* beats(3); a.life.play('giggle'); yield* beats(8); },
  function* sneeze(a, b, toB) { a.life.play('sneeze', { mirror: toB < 0 }); yield* beats(8); b.life.play('spring'); yield* beats(12); b.life.play('look', { mirror: toB > 0 }); yield* beats(10); },
  function* together(a, b, toB) { yield* glance(a, b, toB); a.life.play('dance'); b.life.play('dance', { mirror: true }); yield* beats(14); a.life.play('hop'); b.life.play('hop'); yield* beats(12); },
];
function* beats(n) { for (let i = 0; i < n; i++) yield; }
function* glance(a, b, toB) { a.life.freeze({ look: [toB, 0.1], bend: 0.05 * toB }); b.life.freeze({ look: [-toB, 0.1], bend: -0.05 * toB }); yield* beats(6); a.life.hold = b.life.hold = null; }
let duet = null, pair = [];
function company() {
  const free = beings.filter((b) => !b.script && !b.up && b.d.group.visible);
  if (duet && (hand || sheet.length || pair.some((b) => b.gone || b.script))) { duet = null; quiet = 30; for (const b of pair) if (!b.script && hand?.b !== b && hand?.kind !== 'draw') b.life.hold = null; }
  if (duet) { if (duet.next().done) { duet = null; quiet = 50 + Math.random() * 40; } return; }
  if (calm.matches || hand || sheet.length || free.length < 2 || --quiet > 0) return;
  const row = free.sort((p, q) => p.d.origin[0] - q.d.origin[0]), i = Math.floor(Math.random() * (row.length - 1)); pair = Math.random() < 0.5 ? [row[i], row[i + 1]] : [row[i + 1], row[i]];
  duet = DUETS[turn++ % DUETS.length](...pair, Math.sign(pair[1].d.origin[0] - pair[0].d.origin[0]) || 1);
}

const eventsOf = (e) => { const list = e.getCoalescedEvents?.() ?? []; return list.length ? list : [e]; };
canvas.addEventListener('pointerdown', (e) => {
  if (e.button || hand) return;
  canvas.setPointerCapture(e.pointerId); pointer = e; seenPointer = performance.now(); begin(); hush(); lieDown();
  const held = sheet.length ? null : waiting(onSheet(e)), h = sheet.length || held ? null : touched(e);                                   // a drawing that is not finished goes on, whoever is behind it
  busyDrawing(); if (h) h.b.guest = false; box.let(); if (h?.stuck) { hand = box.grab(e, h); return; }
  const eye = h && !h.piece && h.b.ops.length < MOST_OPS ? h.b : null;                  // a tap on an eye is a poke in it, a line from there is a drawing
  if (h && !eye && h.b.ops.length < MOST_OPS) return poke(e, h);
  for (const b of beings) if (!moving(b)) b.life.freeze({ sway: 0, squash: 1 });
  began = performance.now(); if (sheet.length) pace = min(1900, max(pace, (began - lifted) * 1.8));
  hand = { kind: 'draw', id: e.pointerId, points: [onSheet(e)], color, on: eye, eye, held, loose: 0 }; if (!chosen) hand.color = (held?.fresh ?? sheet)[0]?.color ?? color; inked.add(hand);
});
canvas.addEventListener('pointermove', (e) => {
  pointer = e; seenPointer = performance.now();
  if (!hand || e.pointerId !== hand.id) { if (e.pointerType === 'mouse') canvas.classList.toggle('over', Boolean(touched(e))); return; }
  if (e.pointerType === 'mouse' && !e.buttons) { if (++hand.loose > 2) let_go(e); return; }        // the button came up somewhere we could not see. One such move can be a late one from before the press
  hand.loose = 0;
  const moves = eventsOf(e);
  if (hand.kind === 'press') return press(e, moves);
  if (hand.kind === 'pull') return pull(moves);
  if (hand.kind === 'sticker') return box.move(hand, e);
  for (const m of moves) { const p = onSheet(m), l = hand.points.at(-1); if (hypot(p[0] - l[0], p[1] - l[1]) > 0.012) hand.points.push([p[0], max(-0.35, p[1])]); }
  paint();
});
const onSomebody = (points) => Boolean(ownerOf(points));
function let_go(e) {
  if (!hand || e.pointerId !== hand.id) return;
  const h = hand; hand = null; letGo(); lifted = performance.now(); const free = () => { for (const b of beings) if (!moving(b)) b.life.hold = null; };
  if (h.kind === 'draw') {
    inked.delete(h);
    const l = h.points.reduce((s, p, i) => s + (i ? hypot(p[0] - h.points[i - 1][0], p[1] - h.points[i - 1][1]) : 0), 0);
    free(); if (h.eye && l <= 0.16) { h.eye.life.play('huff'); squeak(); return paint(); } if (sizeOf(h.points) > 0.04) return drawn(h.points, h.color, h.on, h.held);
    // a dot: part of the drawing being made, or a pea of clay with a face on it
    if (h.held?.fresh) backToPaper(h.held, { points: h.points });
    const [x, y] = h.points[0], r = sheet.length ? 0.05 : 0.17, up = sheet.length ? y : max(y, r);
    if (!onSomebody(h.points)) return drawn(Array.from({ length: 18 }, (_, i) => [x + Math.cos(i * 0.37) * r, up + Math.sin(i * 0.37) * r])); paint(); if (sheet.length) rest(); return;
  }
  const { b } = h; b.life.hold = null; if (h.kind === 'sticker') return box.drop(h);
  if (h.kind === 'press') {
    const now = performance.now(), { most, ...mark } = h.mark; b.poked = now - (b.last ?? 0) < 2600 ? b.poked + 1 : 1; b.last = now;
    mark.depth = +min(h.mark.depth * 0.4, mark.r * 0.14).toFixed(3); did(b, { mark }); moves.push(ease(b, h.mark, mark.depth));
    if (h.age > 9) b.life.play('spring'); else if (b.poked >= 4) { b.poked = 0; b.life.play('topple', { mirror: h.mark.path[0].p[0] > 0 }); } else b.life.play(h.mark.path.length > 8 || b.poked === 3 ? 'huff' : 'giggle');
  }
  else { const path = level(simplify(h.path, 0.012), b.d, h.foot), foot = b.d.foot; if (path.length > 1) { b.d.pull(path, true); did(b, { limb: path }); } b.script = settle(b, null, b.d.foot - foot); plop(); }
  if (calm.matches) refresh();
}
canvas.addEventListener('pointerup', let_go); canvas.addEventListener('pointercancel', let_go); canvas.addEventListener('lostpointercapture', let_go);

function look() {
  const watch = pointer && performance.now() - seenPointer < 2600, p = watch ? onSheet(pointer) : null;
  for (const b of beings) { if (!p) { b.life.look = null; continue; } EYES.copy(b.d.eyes[0]?.group.position ?? EYES).add(b.d.group.position); const x = p[0] - EYES.x, y = p[1] - EYES.y, m = max(0.5, hypot(x, y)); b.life.look = [x / m, y / m]; if (b.life.hold && hand?.kind === 'draw') b.life.hold.look = b.life.look; }
}

// ---- the tools
const say = (t) => { $('#say').textContent = t; };
function choose(name, quietly) { color = name; if (!quietly) { box.tint(name); chosen = picked = true; lifted = performance.now(); if (sheet.length) rest(); plop(); say(`${name} clay`); } for (const b of lumps.children) { b.setAttribute('aria-checked', String(b.dataset.color === name)); b.tabIndex = b.dataset.color === name ? 0 : -1; } doc.style.setProperty('--now', css(name)); layPalette(); refresh(); }
for (const name of Object.keys(COLORS).slice(0, 8)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.color = name; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.onclick = () => { begin(); choose(name); }; lumps.append(b); }
lumps.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...lumps.children], b = all[(all.findIndex((q) => q.dataset.color === color) + d + all.length) % all.length]; b.focus(); b.click(); });
$('#undo').onclick = undo;
$('#redo').onclick = redo;

// ---- undo, redo and saves: every change leaves a snapshot of the table, and going back or forward rebuilds from it
const mySaves = saves('clay.saves');
let openId = sessionStorage.getItem('open') || null;                       // the save being edited
const snap = () => JSON.stringify({ id: openId, who: beings.map(({ seed, ops, guest }) => ({ seed, ops, guest: Boolean(guest) })) });
let states = [snap()], now = 0;
const arrows = () => { $('#undo').disabled = !now && !sheet.length; $('#redo').disabled = now >= states.length - 1; };
function record() {
  const s = snap(); if (s !== states[now]) { states.length = now + 1; states.push(s); if (states.length > 200) states.shift(); now = states.length - 1; }
  arrows();
}
function restore(state) {
  const { id, who } = JSON.parse(state), key = ({ seed, ops }) => JSON.stringify([seed, ops]), here = new Map(beings.map((b) => [key(b), b]));
  openId = id; box.let();
  const next = who.map((w) => { const b = here.get(key(w)); here.delete(key(w)); return { w, b }; });
  for (const b of here.values()) leave(b);
  for (const n of next) if (!n.b) { n.b = birth(n.w.ops.map((o) => structuredClone(o)), { seed: n.w.seed, quick: true }); makeRoom(n.b, extent(n.b)); }
  beings.splice(0, beings.length, ...next.map(({ w, b }) => Object.assign(b, { guest: w.guest })));
  history = beings.filter((b) => !b.guest).map((b) => ({ b, made: true })); fit(); store(true); plop(); refresh();
}
function go(by) {
  if (hand || drawingOne) return; busyDrawing(); if (sheet.length) rise(); sculptOn();
  if (states[now + by] === undefined) return; now += by; restore(states[now]); arrows();
}
function undo() { go(-1); }
function redo() { go(1); }
function save() {
  if (drawingOne) return; busyDrawing(); if (sheet.length) rise(); sculptOn();
  const who = beings.filter((b) => !b.guest).map(({ seed, ops }) => ({ seed, ops })); if (!who.length) return note('Draw something first.');
  stage.redraw(); const c = document.createElement('canvas'), k = Math.min(canvas.width, canvas.height); c.width = c.height = 112; c.getContext('2d').drawImage(canvas, (canvas.width - k) / 2, canvas.height - k, k, k, 0, 0, 112, 112);
  const item = mySaves.put(openId, { who, picture: c.toDataURL('image/jpeg', 0.7) }); if (!item) return note('This browser would not save it.');
  openId = item.id; sessionStorage.setItem('open', openId); states[now] = snap(); note(`Saved as ${item.name}.`);
}
$('#save').onclick = save;
// A save is also a library piece: its creatures join whoever is on the table, and the lot saves as a new scene.
function addSaved(s) {
  if (hand || drawingOne) return; busyDrawing(); if (sheet.length) rise(); sculptOn(); begin();
  for (const b of beings.filter((q) => q.guest)) leave(b);
  if (beings.length + s.who.length > MOST) return note(`A scene holds ${MOST}. Undo one first.`);
  for (const w of s.who) { const b = birth(structuredClone(w.ops), { seed: anySeed(), quick: true }); makeRoom(b, extent(b)); history.push({ b, made: true }); }
  openId = null; sessionStorage.removeItem('open'); fit(); store(); plop(); refresh(); note(`Added ${s.name}.`);
}
// ---- "Type it": characters from toys.js, each a list of lines in a 100 by 100 box, go straight to clay as one step
const SIZES = { tiny: 0.45, small: 0.75, medium: 1.1, big: 1.5 };
function make(cast) {
  if (hand || drawingOne) return 'Finish your drawing first.';
  busyDrawing(); if (sheet.length) rise(); sculptOn(); begin();
  for (const b of beings.filter((q) => q.guest)) leave(b);
  if (beings.length + cast.length > MOST) return `A scene holds ${MOST}. Press Clear or Undo first.`;
  const wide = cast.reduce((s, c) => s + SIZES[c.size] * 1.1, 0); let x = room(wide) - wide / 2;
  for (const c of cast) {
    const h = SIZES[c.size], lines = c.lines.map((l) => ({ ...l, points: simplify(lineOf(l.points, x + h * 0.55, h), 0.004) }));
    const low = min(...lines.flatMap((l) => l.points.map((p) => p[1]))); for (const l of lines) l.points = l.points.map(([u, v]) => [u, v - low + 0.04]);
    const [body, ...rest] = lines, [x0, y0, x1] = spanOf(body.points), o = [(x0 + x1) / 2, y0];
    const b = birth([{ stroke: body.points, color: body.color }, ...rest.map((l) => ({ stroke: l.points.map(([u, v]) => [u - o[0], v - o[1]]), color: l.color, ...(l.thin && { thin: true }) }))], { quick: true });
    const [[ex, ey]] = lineOf([[50, 38], [50, 38]], x + h * 0.55, h), wear = c.eyes ? ['eyes', ...c.stickers.filter((n) => n !== 'eyes')] : c.stickers;        // our eyes, where this head wants them
    for (const name of wear) { const fit = name === 'eyes' && c.eyes ? { at: [ex - o[0], ey - low + 0.04 - o[1]], size: h * 0.44, turn: 0 } : kit.fitting(b.d, name), op = { sticker: name, at: fit.at, size: fit.size, turn: fit.turn }; perform(b.d, op).op = op; b.ops.push(op); }
    b.up = 0; b.life.at[1] = 0; b.d.pose(); makeRoom(b, extent(b)); history.push({ b, made: true }); x += h * 1.1;
  }
  fit(); store(); plop(); refresh(); say('Drawn');
}
const describe = () => {
  const box = document.createElement('dialog'); box.className = 'ask';
  box.innerHTML = `<form><h2>Describe it</h2><textarea rows="2" maxlength="200" placeholder="three kittens playing together"></textarea><p role="status">I can draw ${CAN}.</p><button class="go">Draw it</button><button type="button">Cancel</button></form>`;
  const form = box.querySelector('form'), words = box.querySelector('textarea'), status = box.querySelector('p');
  words.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = (e) => { e.preventDefault(); const cast = read(words.value), problem = cast ? make(cast) : `I can only draw ${CAN} so far.`; if (problem) status.textContent = problem; else box.close(); };
  box.querySelector('[type=button]').onclick = () => box.close(); box.onclose = () => box.remove(); document.body.append(box); box.showModal(); words.focus();
};
$('#type').onclick = describe;
addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === document.body && !document.querySelector('dialog[open]')) { e.preventDefault(); describe(); } });
$('#saves').onclick = () => mySaves.show((s) => { busyDrawing(); lieDown(); sheet.length = 0; inked.clear(); wipe(); begin(); restore(JSON.stringify({ id: s.id, who: s.who.map((w) => ({ ...w, guest: false })) })); record(); sessionStorage.setItem('open', openId); note(`Editing ${s.name}.`); }, addSaved);
$('#clear').onclick = () => { lieDown(); busyDrawing(); sheet.length = 0; inked.clear(); wipe(); if (!beings.length) return;
  history = []; openId = null; sessionStorage.removeItem('open'); for (const b of [...beings]) leave(b); store(); note('A clean sheet. Undo brings them back.'); plop(); if (tall > 3.3) moves.push(dolly(3.3)); refresh(); };
addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.target.closest('input, dialog')) return; const k = e.key.toLowerCase(), act = k === 's' ? save : k === 'y' || (k === 'z' && e.shiftKey) ? redo : k === 'z' ? undo : null;
  if (act) { e.preventDefault(); act(); }
});
const soundButton = $('#sound'), nameSound = () => { soundButton.textContent = soundOn() ? 'Mute' : 'Unmute'; };
soundButton.onclick = () => { setSound(!soundOn()); nameSound(); }; nameSound();

const recipe = () => beings.map(({ seed, ops }) => ({ seed, ops }));
let keeper = null;                                   // keep.js, once it is here
const store = (restoring) => { if (!restoring) record(); const who = recipe(); keeper?.drawnOn(); history.length = min(history.length, 200); window.history.replaceState(null, '', who.length ? '#' + encode(who) : location.pathname + location.search); sessionStorage.setItem('mine', location.hash); $('#keep').disabled = !who.length; $('#clear').disabled = !who.length; arrows(); tell(); };
const HINTS = ['Your turn. Draw anything.', 'Pull its head. Poke its tummy.', 'Give it legs, or draw it a friend.', ''];
let noting = 0; const note = (t) => { clearTimeout(noting); $('#hint').textContent = t; say(t); noting = setTimeout(() => { noting = 0; tell(); }, 6000); };
// Who leads the film: the last one drawn, unless it is a small thing beside somebody big. A link keeps the order it was sent with.
const cast = (mine) => {
  mine.reverse().sort((a, b) => (a.seed === 46) - (b.seed === 46) || Boolean(a.up) - Boolean(b.up)); if (given) return mine;
  const size = (b) => b.d.height * (b.d.pulls.length || b.d.pieces.some((p) => p.over) ? 1.4 : 1), big = mine.reduce((a, b) => (size(b) > size(a) ? b : a)); if (mine[0].seed !== 46 && size(mine[0]) < size(big) * 0.75) mine.unshift(...mine.splice(mine.indexOf(big), 1));
  return mine;
};
const limbed = () => beings.some((b) => !b.guest && (b.d.pulls.length || b.d.pieces.some((p) => p.over)));
const tell = () => { if (noting) return; const mine = history.length, at = doc.classList.contains('begun') || mine ? min(mine, 3) : 0; $('#hint').textContent = at === 2 && limbed() ? 'Now draw it a friend.' : HINTS[at]; };
const hush = () => { if (noting) { clearTimeout(noting); noting = 0; tell(); } };
let begun = false; function begin() { if (begun) return; begun = true; doc.classList.add('begun'); }

// The box of ready-made pieces is a file of its own. This is all of the page it can reach.
const box = stickerBox({
  kit, canvas, toScreen, onSheet, unit, local, beings, birth, stand, did, note, say, begin, plop, squeak, refresh, room, calm,
  colour: () => color, last: () => history.findLast((h) => beings.includes(h.b))?.b, full: (b) => b.ops.length >= MOST_OPS, crowd: () => beings.length >= MOST && !beings.some((b) => b.guest),
  remember(b, back) { b.fresh = null; history.push({ b, back }); fit(); store(); }, watch(e) { pointer = e; seenPointer = performance.now(); },
  finish() { busyDrawing(); if (sheet.length) rise(); sculptOn(); }, settle(b, piece, from) { b.script = settle(b, piece, from); },
});

// for scripts/draw-reel.mjs and the console
window.draw = { stage, box, beings, kit, birth, drawn, recipe, where: (b, [x, y]) => toScreen(x + b.d.origin[0], y - b.d.foot), get hand() { return hand; }, get sheet() { return sheet; } };

// ---- a drawing that makes itself, line by line: the first thing on the page, and "Draw one for me"
let next = Math.floor(Math.random() * SKETCHES.length), drawingOne = false;
const lineOf = (line, x, h) => new THREE.CatmullRomCurve3(line.map(([a, b]) => new THREE.Vector3(x + (a - 50) / 100 * h, (97 - b) / 100 * h, 0)), false, 'centripetal').getPoints(line.length * 5).map((p) => [p.x, p.y]);
function room(w) {                                    // a gap that is wide enough, or the emptier end of the row
  const at = beings.map(extent).sort((a, b) => a[0] - b[0]), h = half(); if (!at.length) return 0;
  const lo = at[0][0], hi = at.at(-1)[1], gap = at.findIndex((e, i) => i && e[0] - at[i - 1][1] > w + 0.24); if (gap > 0) return (at[gap - 1][1] + at[gap][0]) / 2;
  const left = lo + h, right = h - hi; return left >= right ? max(lo - w / 2 - 0.15, min(lo - w / 2 - 0.15, -h + left / 2)) : min(hi + w / 2 + 0.15, max(hi + w / 2 + 0.15, h - right / 2));
}
$('#one').onclick = async () => {
  if (drawingOne) return; begin(); drawingOne = true; $('#one').setAttribute('aria-disabled', 'true');                  // looks pressed until the drawing is done
  const { name, lines } = SKETCHES[next++ % SKETCHES.length], names = Object.keys(COLORS), h = 1.35, x = room(h); say(`Drawing ${name}`); if (Math.abs(x) + h / 2 + 0.1 > half()) { stepBack(Math.abs(x) + h / 2 + 0.1); await new Promise((q) => setTimeout(q, calm.matches ? 50 : 620)); }
  const worn = beings.map((b) => b.ops[0].color); if (!chosen || worn.includes(color)) color = names.slice(0, 6).find((n) => !worn.includes(n)) ?? color;
  for (const [i, line] of lines.entries()) {
    busyDrawing();                                    // the clay waits for the last line, however long a slow phone takes over each one
    const p = lineOf(line, x, h), c = i ? names[(names.indexOf(color) + (i > 1 && lines.length > 3 ? 2 : 1)) % 6] : color; color = c;
    if (!calm.matches) for (let k = 3; k <= p.length; k += 5) { const l = { points: p, color: c, upTo: k }; inked.add(l); paint(); inked.delete(l); await new Promise((r) => setTimeout(r, 28)); }
    drawn(p, c); await new Promise((r) => setTimeout(r, calm.matches ? 0 : 160));
  }
  drawingOne = false; $('#one').removeAttribute('aria-disabled'); say(`${name[0].toUpperCase()}${name.slice(1)} is on the table`);
};
for (const b of document.querySelectorAll('[data-copy]')) b.onclick = async () => { const el = $(b.dataset.copy); try { await navigator.clipboard.writeText(el.textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(el); b.textContent = 'Selected'; } setTimeout(() => { b.textContent = 'Copy'; }, 1600); };
const films = new IntersectionObserver((list) => { for (const { target: v, isIntersecting } of list) { if (isIntersecting && !calm.matches) v.play().catch(() => {}); else v.pause(); } }, { threshold: 0.4 });
for (const v of document.querySelectorAll('.films video')) films.observe(v);

// The cat in the page's own HTML is already being drawn in crayon while this file loads. Here it turns to clay.
const cat = () => { const wide = canvas.clientWidth > canvas.clientHeight, x = wide ? 1.35 : 0.62, h = wide ? 1.4 : 1.02, path = $('#sketch path'), l = path.getTotalLength(); return Array.from({ length: 140 }, (_, i) => path.getPointAtLength(l * i / 139)).map((p) => [x + (p.x - 50) / 100 * h, (97 - p.y) / 100 * h]); };
size(); choose(color, true);
const [drawnBy, place, words] = location.hash.slice(1).split('.'), shared = decode(drawnBy), given = shared && place && { place, words: decodeURIComponent(words ?? '') };
if (shared) { shared.forEach((w) => birth(w.ops, { seed: w.seed, quick: true })); fit(); begin(); store(); for (const b of beings) b.life.play('wave'); if (sessionStorage.getItem('mine') !== location.hash) note('Somebody made this for you. Draw one back.'); }
else Promise.race([$('#sketch path').getAnimations?.()[0]?.finished, new Promise((r) => setTimeout(r, 1600))]).then(() => { if ($('#sketch') && !recipe().some((w) => w.seed === 46)) { birth([{ stroke: simplify(cat(), 0.004), color: 'tomato' }], { seed: 46 }).guest = true; if (!now) states = [snap()]; $('#keep').disabled = false; if (!chosen) choose('sky', true); } });
layPalette(); doc.classList.add('live'); sessionStorage.removeItem('again'); tell(); if (calm.matches) { for (const b of beings) b.life.step(); refresh(); }
addEventListener('hashchange', () => { sculptOn(); const w = decode(location.hash.slice(1).split('.')[0]); if (w) { [...beings].forEach(leave); w.forEach((q) => birth(q.ops, { seed: q.seed, quick: true })); refresh(); } });

// A graphics card short of memory can drop the whole table. The browser mostly gives it back; if not, start again: the drawing is in the address.
canvas.addEventListener('webglcontextlost', () => setTimeout(() => { if (stage.renderer.getContext().isContextLost()) window.noClay('The clay went missing.'); }, 1500));
let seen = true, open = false;
const run = () => (seen && !open && !held ? stage.play() : stage.pause());
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(table); run();
import('./keep.js').then((m) => { keeper = m.keep({ finish() { rise(); sculptOn(); }, recipe: () => { const mine = beings.filter((b) => !b.guest); return (mine.length ? cast(mine) : beings).map(({ seed, ops }) => ({ seed, ops })); }, encode, sceneCode, kit, given, still() { stage.redraw(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = canvas.width; c.height = canvas.height; g.drawImage(canvas, 0, 0); g.drawImage(ink, 0, 0, c.width, c.height); return c; }, focus() { const mine = beings.filter((b) => !b.guest), all = mine.length ? mine : beings; if (!all.length) return null; const xs = all.flatMap(extent), [x, y] = toScreen((min(...xs) + max(...xs)) / 2, all.reduce((s, b) => s + b.d.origin[1] + b.d.foot + b.d.height / 2, 0) / all.length); return [x / canvas.clientWidth, y / canvas.clientHeight]; }, setOpen(v) { open = v; run(); } }); keeper.drawnOn(); });

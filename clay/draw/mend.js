// Most people draw a house in six lines and shade a cat in with thirty. Read one at a time those are sticks; read
// together, the way anybody looking at the paper does, they are one shape. Whatever the open lines of a drawing close
// off or shade in becomes a closed line of its own, a body, and what sticks out of it stays a line: an arm, a tail.
const { min, max, abs, hypot, ceil, round } = Math;
const spanOf = (pts) => pts.reduce((b, [x, y]) => [min(b[0], x), min(b[1], y), max(b[2], x), max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const lengthOf = (pts) => pts.reduce((s, p, i) => (i ? s + hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const sizeOf = (pts) => { const [a, b, c, d] = spanOf(pts); return max(c - a, d - b); };

// How often a line runs over itself: a shape somebody drew hardly does, a scribble does all the time.
function crossings(p) {
  let n = 0; const side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  for (let i = 1; i < p.length; i++) for (let k = i + 2; k < p.length; k++) if (side(p[i - 1], p[i], p[k - 1]) * side(p[i - 1], p[i], p[k]) < 0 && side(p[k - 1], p[k], p[i - 1]) * side(p[k - 1], p[k], p[i]) < 0) n++;
  return n;
}
// A snail's shell goes round and round one way. It is a coil, and meant to be one.
function spiral(p) { let sum = 0, all = 0; for (let i = 2; i < p.length; i++) { const a = [p[i - 1][0] - p[i - 2][0], p[i - 1][1] - p[i - 2][1]], b = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]], t = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); sum += t; all += abs(t); } return abs(sum) > 7 && abs(sum) > all * 0.7; }

// Distance from every cell to the nearest cell of a set, in cells: twice over the sheet, good to a few hundredths.
function distance(set, nx, ny) {
  const d = new Float32Array(nx * ny); for (let q = 0; q < d.length; q++) d[q] = set[q] ? 0 : 1e6;
  const see = (q, i, j, a, b, w) => { const x = i + a, y = j + b; if (x >= 0 && x < nx && y >= 0 && y < ny) d[q] = min(d[q], d[x + nx * y] + w); }, D = Math.SQRT2, K = Math.sqrt(5);
  const around = (q, i, j, s) => { see(q, i, j, -s, 0, 1); see(q, i, j, 0, -s, 1); see(q, i, j, -s, -s, D); see(q, i, j, s, -s, D); see(q, i, j, -2 * s, -s, K); see(q, i, j, 2 * s, -s, K); see(q, i, j, -s, -2 * s, K); see(q, i, j, s, -2 * s, K); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) around(i + nx * j, i, j, 1);
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) around(i + nx * j, i, j, -1);
  return d;
}
function spread(from, open, nx) { const seen = new Uint8Array(open.length), todo = [from]; seen[from] = 1; while (todo.length) { const q = todo.pop(); for (const n of [q - 1, q + 1, q - nx, q + nx]) if (n >= 0 && n < open.length && !seen[n] && open[n]) { seen[n] = 1; todo.push(n); } } return seen; }

// Round the edge of a set of cells, as a line.
function edge(set, nx) {
  const start = set.indexOf(1), way = [1, 1 + nx, nx, nx - 1, -1, -1 - nx, -nx, 1 - nx], out = []; let q = start, dir = 0;
  do { out.push(q); let k = 0; dir = (dir + 6) % 8; while (k < 8 && !set[q + way[dir]]) { dir = (dir + 1) % 8; k++; } if (k === 8) break; q += way[dir]; } while (q !== start && out.length < 9000);
  return out;
}

const areaOf = (p) => abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
const holdsPoint = (poly, [x, y]) => { let odd = false; for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const [ax, ay] = poly[i], [bx, by] = poly[k]; if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) odd = !odd; } return odd; };
const toLine = ([x, y], line) => line.reduce((d, [bx, by], i) => { if (!i) return d; const [ax, ay] = line[i - 1], ex = bx - ax, ey = by - ay, t = min(1, max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return min(d, hypot(x - ax - ex * t, y - ay - ey * t)); }, Infinity);
// How much of a shape the crayon has gone over, 0 to 1.
function covered(poly, lines) {
  const [x0, y0, x1, y1] = spanOf(poly); let all = 0, done = 0;
  for (let j = 0; j < 18; j++) for (let i = 0; i < 18; i++) { const p = [x0 + (x1 - x0) * (i + 0.5) / 18, y0 + (y1 - y0) * (j + 0.5) / 18]; if (!holdsPoint(poly, p)) continue; all++; if (lines.some((l) => toLine(p, l.points) < 0.05)) done++; }
  return all ? done / all : 0;
}
function hullOf(points) {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } return h; };
  const h = [...half(s).slice(0, -1), ...half(s.reverse())]; return h;
}
// A small thing scribbled in solid, an eye or a nose, is a dot and not a tangle of string.
export function blob(l) {
  if (l.closed && crossings(l.points) < 4) return l;
  const [x0, y0, x1, y1] = spanOf(l.points), w = x1 - x0, h = y1 - y0; if (max(w, h) > 0.5 || w > h * 1.7 || h > w * 1.7 || lengthOf(l.points) < 4 * max(w, h)) return l;
  const hull = hullOf(l.points); return hull.length > 5 && covered(hull, [l]) > 0.8 ? { ...l, points: hull, closed: true } : l;
}
// People draw an outline first and colour it in. The outline is then not a black lump with stripes on it but a shape
// in the colour it was filled with, and what was drawn inside it stays on top, whichever came first.
export function colourIn(lines) {
  const shapes = lines.filter((l) => l.closed && crossings(l.points) < 4).sort((a, b) => areaOf(a.points) - areaOf(b.points)), loose = lines.filter((l) => !shapes.includes(l)), used = new Set(), worn = new Map();
  for (const s of shapes) for (const color of new Set(loose.map((l) => l.color))) {
    const fill = loose.filter((l) => l.color === color && !used.has(l) && l.points.filter((p) => holdsPoint(s.points, p) || toLine(p, s.points) < 0.06).length > l.points.length * 0.85);
    if (fill.reduce((n, l) => n + lengthOf(l.points), 0) < 4 * sizeOf(s.points) || covered(s.points, fill) < 0.6) continue;
    for (const l of fill) used.add(l); worn.set(s, color);
  }
  return lines.filter((l) => !used.has(l)).map((l) => (worn.has(l) ? { ...l, color: worn.get(l) } : lines.some((o) => o !== l && o.closed && sizeOf(o.points) > sizeOf(l.points) && holdsPoint(o.points, l.points[0])) ? blob(l) : l));
}

const N = 96, PAD = 30;                             // cells along the longer side, and paper round it for the gaps to close on
function bodyOf(lines, reaches, least) {
  const all = lines.flatMap((l) => l.points), [x0, y0, x1, y1] = spanOf(all), size = max(x1 - x0, y1 - y0), cell = size / N; if (!(size > 0.25)) return null;
  const nx = ceil((x1 - x0) / cell) + PAD * 2 + 1, ny = ceil((y1 - y0) / cell) + PAD * 2 + 1, at = ([x, y]) => round((x - x0) / cell) + PAD + nx * (round((y - y0) / cell) + PAD), ink = new Uint8Array(nx * ny);
  for (const { points: p } of lines) for (let i = 1; i < p.length; i++) { const n = ceil(hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / cell) + 1; for (let k = 0; k <= n; k++) ink[at([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / n])] = 1; }
  const far = distance(ink, nx, ny), pen = 2.5, thin = 5.5, ear = 10; let found = null;
  for (const reach of reaches) {
    const r = reach * N, outside = spread(0, far.map((v) => (v > r ? 1 : 0)), nx), deep = distance(outside, nx, ny);                       // gaps up to twice the reach are closed
    const clay = deep.map((v) => (v > r - pen ? 1 : 0)), core = distance(clay.map((v) => 1 - v), nx, ny).map((v) => (v > thin ? 1 : 0));   // what is left where the clay is thicker than any line
    let best = null, most = 0; const done = new Uint8Array(core.length);
    for (let q = 0; q < core.length; q++) if (core[q] && !done[q]) { const part = spread(q, core, nx); let n = 0; for (let k = 0; k < part.length; k++) if (part[k]) { done[k] = 1; n++; } if (n > most) { most = n; best = part; } }
    if (!best) continue;
    const near = distance(best, nx, ny), body = near.map((v, q) => (v <= ear && clay[q] ? 1 : 0)), n = body.reduce((a, v) => a + v, 0); if (n < least * N * N) continue;
    let drawn = 0, held = 0; for (let q = 0; q < ink.length; q++) if (ink[q]) { drawn++; held += body[q]; }
    if (found && held < found.held * 1.1) continue;                       // closing wider gaps has to bring in more of the drawing
    let line = edge(body, nx).map((q) => [x0 + (q % nx - PAD) * cell, y0 + (Math.floor(q / nx) - PAD) * cell]);
    for (let pass = 0; pass < 4; pass++) line = line.map((p, i) => [0, 1].map((k) => p[k] / 2 + (line.at(i - 1)[k] + line[(i + 1) % line.length][k]) / 4));
    line = line.filter((_, i) => i % 2 === 0); line.push(line[0]);
    const inner = distance(body.map((v) => 1 - v), nx, ny), out = distance(body, nx, ny); found = { points: line, size, held, tight: reach < 0.06, depth: (p) => { const q = at(p); return (body[q] ? inner[q] : -out[q]) / N; } };
    if (held > drawn * 0.8) break;
  }
  return found;
}

// The lines of one drawing, { points, color, closed }, with its open ones put together where they make a shape.
export function mend(lines, contrast = (c) => c) {
  const wild = (l) => (l.wild ??= crossings(l.points) > 3), big = max(...lines.map((l) => sizeOf(l.points))), several = lines.filter((l) => sizeOf(l.points) > big * 0.5).length > 1;
  const loose = lines.filter((l) => (l.closed ? several && wild(l) : true)), heads = lines.filter((l) => !loose.includes(l) && sizeOf(l.points) > big * 0.25);
  if (!loose.length || (loose.length === 1 && (loose[0].closed || !(wild(loose[0]) || (lengthOf(loose[0].points) > 5 * big && !spiral(loose[0].points)))))) return lines;
  const attempt = (some) => {
    const ink = some.reduce((s, l) => s + lengthOf(l.points), 0) / max(...some.map((l) => sizeOf(l.points)), 1e-6), free = !heads.length;
    const body = bodyOf(some, free ? (ink > 4.5 ? [0.05, 0.08, 0.12, 0.17, 0.23] : [0.05, 0.08]) : [0.04], free ? 0.16 : 0.2); if (!body) return null;
    const over = heads.filter((h) => { const [a, b, c, d] = spanOf(h.points); return body.depth([(a + c) / 2, (b + d) / 2]) > 0.02; }), room = areaOf(body.points);
    if (over.some((h) => !(areaOf(h.points) < room * 0.25 && h.points.filter((p) => body.depth(p) > -0.02).length > h.points.length * 0.6))) return null;       // rays round a sun are no body, but big eyes in the outline of a face are only eyes
    return body;
  };
  const colors = [...new Set(loose.map((l) => l.color))]; let out = lines.slice(), found = false;
  const put = (some, body) => {
    found = true; const ink = {}; for (const l of some) ink[l.color] = (ink[l.color] ?? 0) + lengthOf(l.points);
    const color = Object.keys(ink).sort((a, b) => ink[b] - ink[a])[0], [x0, y0, x1, y1] = spanOf(some.flatMap((l) => l.points)), inBox = ([x, y]) => [min(x1, max(x0, x)), min(y1, max(y0, y))], depth = (p) => body.depth(inBox(p));
    const inner = [], limbs = [];
    for (const l of some) {
      const on = l.points.filter((p) => depth(p) > 0.045).length / l.points.length; if (on > 0.55 && !wild(l) && l.color === color) { inner.push({ ...l, color: contrast(color) }); continue; } if (on > 0.55 && l.color !== color && !wild(l)) { inner.push(l); continue; }
      if (wild(l)) continue;
      if (body.tight) { let deep = []; const mark = () => { if (lengthOf(deep) > body.size * 0.15) inner.push({ ...l, points: deep, closed: false, color: contrast(color) }); deep = []; }; for (const p of l.points) if (depth(p) > 0.06) deep.push(p); else mark(); mark(); }          // a jaw that turns in and goes on as the mouth
      let run = null; const end = () => { if (run && lengthOf(run) > body.size * 0.13) limbs.push({ ...l, points: run, closed: false, limb: true }); run = null; };
      l.points.forEach((p, i) => { if (depth(p) < 0) (run ??= i ? [l.points[i - 1]] : []).push(p); else if (run) { run.push(p); end(); } }); end();
    }
    out = [{ points: body.points, color, closed: true }, ...out.filter((l) => !some.includes(l)), ...limbs.slice(0, 8), ...(body.tight && inner.length < 4 ? inner : [])];
  };
  for (const c of colors) { const some = loose.filter((l) => l.color === c), body = attempt(some); if (body) put(some, body); }
  if (!found && colors.length > 1) { const body = attempt(loose); if (body) put(loose, body); }
  return out;
}

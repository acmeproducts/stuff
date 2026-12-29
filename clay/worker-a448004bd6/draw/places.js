// Where the creatures of a drawing perform. The page builds these scenes to film them, and a worker builds the same
// ones first to sculpt what is in them.
import * as THREE from '../../three-0.162.0/build/three.module.min.js';
import { drawing, starring } from '../scenes/doodle.js';

export const SHAPE = { width: 1080, height: 1080, label: 'Your clay creatures' };
// Sets that already exist, with the drawing in the star's place, or the paper they were drawn on.
export const PLACES = {
  pond: () => import('../scenes/lily-pond.js'), hill: () => import('../scenes/balloon-hill.js'), hello: () => import('../scenes/clay-letters.js'), paper: null,
};

// The film's own framing: everyone centred on the sheet, as large as they fit.
export function posed(who, kit) {
  const all = who.map(({ seed, ops }) => { const d = kit.doodle([], { seed, eyes: false }); ops.forEach((o) => (o.stroke ? d.add({ points: o.stroke, local: d.pieces.length > 0 }) : o.limb ? d.pull(o.limb, true) : o.sticker && d.stick(o))); const [ox, oy] = d.origin, box = { left: ox + d.left, right: ox + d.right, top: Math.max(0, oy + d.foot) + d.height }; d.dispose(); return box; });
  const left = Math.min(...all.map((b) => b.left)), right = Math.max(...all.map((b) => b.right)), top = Math.max(...all.map((b) => b.top)), mid = (left + right) / 2 + top * 0.1;
  return { who: who.map((w) => ({ ...w, ops: w.ops.map((o, i) => (i ? o : { ...o, stroke: o.stroke.map(([x, y]) => [x - mid, y]) })) })), tall: Math.max(1, top * 1.4, (right - left + top * 0.3) * 1.2), middle: top * 0.6 };
}

// The scene of a job { place, who, say }, with every piece it sculpts written down in `work`, or taken from there.
export function sceneOf({ place, who, say }, show, kit, work) {
  const scene = kit.sculpted(work, () => (show ? starring(show, { who, say }) : drawing({ ...posed(who, kit), seconds: 8 })));
  return { ...scene, build: (ctx) => kit.sculpted(work, () => scene.build(ctx)) };
}

// Everything a job needs sculpted. Nothing is drawn, so this runs where there is no page.
export async function sculptAll(job, kit, made = () => {}) {
  const pieces = [], work = { pieces };
  Object.defineProperty(pieces, 'push', { value: (...p) => { const n = Array.prototype.push.apply(pieces, p); made(n); return n; } });   // so the page can count them as they come
  const { meta, build } = sceneOf(job, await PLACES[job.place]?.(), kit, work), { width, height } = SHAPE;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, width / height, 0.25, 80), set = kit.claySet(scene, { ...meta.set, light: meta.light });
  build({ THREE, kit, scene, camera, set, renderer: null, aspect: width / height, width, height, headless: false, meta });
  return work.pieces;
}

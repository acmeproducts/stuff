// The worker behind keep.js. Workers have no import maps, so site/three.mjs gives it copies of its files that name
// three.js by address.
import * as claykit from '../lib/claykit.js';
import * as claytext from '../lib/claytext.js';
import * as claydoodle from '../lib/claydoodle.js';
import { alive, ACTS } from '../lib/clayalive.js';
import { sculptAll } from './places.js';

onmessage = async ({ data }) => {
  // No answer would leave the page waiting. Without a list it sculpts for itself.
  // Each piece is counted out loud as it is made, so the page can show that the clay is still moving.
  const pieces = await sculptAll(data, { ...claykit, ...claytext, ...claydoodle, alive, ACTS }, (made) => postMessage({ made })).catch((e) => { console.error(e); return []; });
  postMessage(pieces, pieces.flatMap((p) => [...Object.values(p.attributes), p.index].map((a) => a.buffer)));
};

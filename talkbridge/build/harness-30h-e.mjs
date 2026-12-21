#!/usr/bin/env node
/* 30·pre-ship-h1 differential (child of harness-30h.mjs): the whole 28·post-ship script on the ACCEPTED 30·pre-ship page and on the
   hotfix (TB_30H_STAGE_FILE), identical but the declared differences: the build line, KC-1's own kc_ lines, the log limiter's
   dropped count, the lines the 30·pre-ship differential already declared; idb only, the start-up timer's joiner_create_control.
   TB_RIG_IDB=1 gives each phone an IndexedDB. Writes {rows:[{n, ok, m}]} to TB_30H_OUT. */
import fs from 'node:fs';
import { runBoth, KEYS, diff } from './rig-28pos.mjs';
import { basePage, STAGE_TAG } from './assemble-30h.mjs';
const stage = fs.readFileSync(process.env.TB_30H_STAGE_FILE, 'utf8');
/* both builds: a device that may create rooms — its own three keys (KC-1 blocks the create sheet without them; the base never did) */
const force = (h) => h.replace('<head>', '<head><script>window.matchMedia = (q) => ({ matches: /standalone/.test(q), addEventListener() {}, addListener() {} }); try { localStorage.setItem(\'tb_dg_key\', \'dg-own\'); localStorage.setItem(\'tb_cf_tid\', \'tid-own\'); localStorage.setItem(\'tb_cf_tok\', \'tok-own\'); } catch (_) {}</script>');
const rows = [];
let snapA, snapC, RA, RC;
try { ({ snapA, snapC, RA, RC } = await runBoth(force(basePage()), force(stage))); }
catch (e) { rows.push({ n: 'the run', ok: false, m: String(e && e.stack || e).slice(0, 500) }); fs.writeFileSync(process.env.TB_30H_OUT, JSON.stringify({ rows })); process.exit(0); }
const strip = (s) => {
  const c = JSON.parse(JSON.stringify(s));
  c.log = (c.log || []).map((l) => { if (l && l.d && 'dropped' in l.d) { const d = { ...l.d }; delete d.dropped; return { ...l, d }; } return l; })
    .filter((l) => !(process.env.TB_RIG_IDB && l.ev === 'joiner_create_control'))
    .filter((l) => l.ev !== 'build' && !/^kc_/.test(l.ev) && l.ev !== 'read_receipts_deferred' && l.ev !== 'cr3_recover' && l.ev !== 'cr3_local_missed_pill_dropped');
  const greet = (m) => (m && (m.type === 'hello' || m.type === 'hello-ack') && 'dev' in m) ? Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'dev')) : m;
  if (Array.isArray(c.wire)) c.wire = c.wire.map(greet);
  if (Array.isArray(c.sockets)) for (const sk of c.sockets) if (sk && Array.isArray(sk.sent)) sk.sent = sk.sent.map(greet);
  return c;
};
/* declared (KC-1 (a)): a partial key set in memory ({dg} only) next to a complete own set — the base MIXED them field by field
   (dg from memory, TURN from storage); the hotfix uses the complete own set whole. Asserted below, then compared as equal. */
const KEYS1 = {};
for (const side of ['X', 'Y']) { KEYS1[side] = [snapA[side].keys && snapA[side].keys[1], snapC[side].keys && snapC[side].keys[1]]; }
for (const side of ['X', 'Y']) { const a = strip(snapA[side]), c = strip(snapC[side]); if (Array.isArray(a.keys) && Array.isArray(c.keys)) { a.keys = a.keys.slice(); c.keys = c.keys.slice(); a.keys[1] = c.keys[1] = '@KEYS1@'; } for (const k of KEYS) { const out = []; diff(a[k], c[k], side + '.' + k, out); rows.push({ n: side + '.' + k + ' identical', ok: out.length === 0, m: out.slice(0, 6).join(' | ') }); } }
for (const side of ['X', 'Y']) { const [b, h] = KEYS1[side]; rows.push({ n: side + ': a partial set in memory beside a complete own set — the base mixed them, the hotfix uses the own set whole', ok: !!(b && h && b.dg === 'dg-mem' && b.tid === 'tid-own' && b.tok === 'tok-own' && h.dg === 'dg-own' && h.tid === 'tid-own' && h.tok === 'tok-own'), m: JSON.stringify([b, h]) }); }
rows.push({ n: 'no uncaught error on either build', ok: [RA.X, RA.Y, RC.X, RC.Y].every((I) => I.errors.length === 0), m: [RA.X, RA.Y, RC.X, RC.Y].flatMap((I) => I.errors).join(' | ').slice(0, 500) });
const mode = (W) => { try { return W.w.TS && W.w.TS.mode; } catch (_) { return null; } };
rows.push({ n: 'both builds ran the chat store in mode ' + (process.env.TB_RIG_IDB ? 'idb' : 'ls') + ' on both phones', ok: [RA.X, RA.Y, RC.X, RC.Y].every((W) => mode(W) === (process.env.TB_RIG_IDB ? 'idb' : 'ls')), m: [RA.X, RA.Y, RC.X, RC.Y].map(mode).join(',') });
rows.push({ n: 'KC-1 is live on the hotfix and absent from the base (CALL.keys is the part\'s)', ok: typeof RC.X.w.kcUseSet === 'function' && typeof RA.X.w.kcUseSet === 'undefined' && stage.indexOf("c: '" + STAGE_TAG + "'") !== -1, m: '' });
fs.writeFileSync(process.env.TB_30H_OUT, JSON.stringify({ rows }));
process.exit(0);

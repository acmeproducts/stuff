#!/usr/bin/env node
/* 30·pre-ship-h1 gate — LIVE HOTFIX, COMPLETE KEY SETS (§7.27). Structure (B1, B2, W), the install files (F), the build line (I),
   and the differential (E): the whole 28·post-ship script on the ACCEPTED 30·pre-ship page and on the hotfix, identical but the
   declared differences — (a) jsdom as it is, (b) an IndexedDB in each phone. KC-1's behaviour is gated in real Chromium by
   harness-kc1-browser.mjs. Run under the accepted-bytes loader (the accepted page is a forwarder once the hotfix is live). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { basePage, assemblePage, assembleManifests, applyIdentity, IDENTITY, PARTS, PART_DECL, STAGE_PAGE, STAGE_TAG, BUILT, MANIFEST_NAME, MANIFEST_IOS_NAME, TAIL } from './assemble-30h.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const quiet = process.argv.includes('--quiet');
const OVR = process.env.TB_30H_PARTS ? JSON.parse(process.env.TB_30H_PARTS) : {};
const PT = Object.fromEntries(PARTS.map((f) => [f, fs.readFileSync(OVR[f] || path.join(root, f), 'utf8')]));
const stage = process.env.TB_30H_PAGE ? fs.readFileSync(process.env.TB_30H_PAGE, 'utf8') : fs.readFileSync(path.join(root, 'talkbridge-app', STAGE_PAGE), 'utf8');
const base = basePage();
let pass = 0, fail = 0;
const T = async (n, f) => { try { await f(); pass++; if (!quiet) console.log('  ok  ' + n); } catch (e) { fail++; console.log('FAIL  ' + n + ' — ' + ((e && e.message) || e)); } };
const assert = (c, m) => { if (!c) throw new Error(m); };
const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
const contractOf = (t) => { const m = /\/\* @contract([\s\S]*?)\*\//.exec(t); return m ? m[1] : ''; };
const rx = (s) => s.replace(/[.$]/g, (c) => '\\' + c);

await T('B1 the hotfix is the accepted 30·pre-ship page + its identity edits (its manifests ×2, the build line) + KC-1 appended — nothing else', () => {
  assert(stage === assemblePage({ parts: PT }), 'the hotfix is not the assembled output');
  const edited = applyIdentity(base);
  for (const r of IDENTITY) { assert(base.split(r.find).length - 1 === r.n, r.id + ' not ' + r.n + 'x in the base'); assert(stage.indexOf(r.find) === -1, r.id + ' left in the hotfix'); }
  const head = edited.slice(0, -TAIL.length); assert(stage.startsWith(head) && stage.endsWith(TAIL), 'the edited base is not the hotfix\'s head');
  assert(stage.slice(head.length, -TAIL.length) === PARTS.map((f) => '\n\n' + PT[f]).join(''), 'more than the part was appended');
});
for (const P of PART_DECL) await T('B2 ' + path.basename(P.file) + ': each symbol it adds is declared, bound once in the hotfix, never in the base; its markers are its own prefix, absent from the base, and logged; it replaces nothing', () => {
  const text = PT[P.file], c = contractOf(text);
  assert(/replaces:\s*\(none\)/.test(c), 'replaces');
  const declared = (/adds:([^\n]*)/.exec(c) || ['', ''])[1].split(',').map((x) => x.trim()).filter(Boolean);
  assert(declared.length === P.symbols.length && P.symbols.every((x) => declared.includes(x)), 'declared ' + declared.join(',') + ' ≠ ' + P.symbols.join(','));
  const js = code(stage), bjs = code(base);
  for (const x of P.symbols) {
    const re = new RegExp('(?:^function\\s+' + rx(x) + '\\s*\\(|^var\\s+(?:[^;\\n]*[ ,])?' + rx(x) + '\\s*=)', 'mg');
    assert((js.match(re) || []).length === 1, x + ' bound ' + (js.match(re) || []).length + 'x');
    assert(!new RegExp('(^|[^A-Za-z0-9_.$])' + rx(x) + '(?![A-Za-z0-9_$])').test(bjs), x + ' already named in the base');
  }
  assert(bjs.indexOf("'" + P.prefix) === -1, P.prefix + ' already a marker prefix in the base');
  for (const mk of P.markers) { assert(mk.indexOf(P.prefix) === 0, mk + ' not ' + P.prefix); assert(text.indexOf("Log('" + mk.slice(P.prefix.length) + "'") !== -1, mk + ' never logged'); }
});
await T('W the wraps are exactly the declared ones, each assigned once in the part, the original kept', () => {
  for (const P of PART_DECL) {
    const t = code(PT[P.file]), c = contractOf(PT[P.file]);
    for (const w of P.wraps) {
      assert((t.match(new RegExp('^' + rx(w) + ' = function', 'mg')) || []).length === 1, path.basename(P.file) + ': ' + w + ' not wrapped once');
      assert(new RegExp('(?:var |, )(_\\w+) = ' + rx(w) + '[,;]').test(t), path.basename(P.file) + ': ' + w + ' original not kept');
      assert(c.indexOf(w) !== -1, path.basename(P.file) + ': ' + w + ' not in its contract');
    }
    const assigned = [...t.matchAll(/^([A-Za-z_$][\w$.]*) = function/mg)].map((m) => m[1]);
    assert(assigned.every((a) => P.wraps.includes(a)), path.basename(P.file) + ' reassigns undeclared ' + assigned.filter((a) => !P.wraps.includes(a)).join(','));
  }
});
await T('I the hotfix logs its own build line once; the accepted stage\'s line is gone', () => {
  const rec = "log('build', { c: '" + STAGE_TAG + "', file: 'talkbridge-app/" + STAGE_PAGE + "', built: '" + BUILT + "' }, 'ok');";
  assert(stage.split(rec).length - 1 === 1, 'the build line');
  assert(stage.indexOf("c: 'turn30-pre-ship-c1'") === -1, '30·pre-ship tag still logged');
});
await T('F the hotfix\'s manifests: Android starts THIS page (teal, the folder id); the iPhone\'s is the accepted one; the page links them by platform', () => {
  const m = assembleManifests(), c = JSON.parse(m.chrome), i = JSON.parse(m.ios);
  assert(c.start_url === './' + STAGE_PAGE && c.id === '/stuff/talkbridge-app/' && c.background_color === '#2E8B8B', 'chrome ' + JSON.stringify(c));
  assert(!('start_url' in i) && !('id' in i), 'ios ' + JSON.stringify(i));
  for (const f of [MANIFEST_NAME, MANIFEST_IOS_NAME]) assert(fs.readFileSync(path.join(root, 'talkbridge-app', f), 'utf8') === (f === MANIFEST_NAME ? m.chrome : m.ios), f + ' is not the assembled output');
  assert(stage.split("'" + MANIFEST_IOS_NAME + "' : '" + MANIFEST_NAME + "'").length - 1 === 2 && stage.indexOf("'tb-manifest-turn30-pre-ship.webmanifest'") === -1, 'manifest names');
});
function variant(idb) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tb30h-')), 'e.json');
  execFileSync(process.execPath, [path.join(root, 'talkbridge/build/harness-30h-e.mjs')], { stdio: 'ignore', env: { ...process.env, TB_RIG_IDB: idb ? '1' : '', TB_30H_OUT: f, TB_30H_STAGE_FILE: process.env.TB_30H_PAGE || path.join(root, 'talkbridge-app', STAGE_PAGE) }, timeout: 1200000 });
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
for (const [label, idb] of [['E(a) jsdom as it is — the chat store in mode ls', false], ['E(b) an IndexedDB in each phone — the chat store in mode idb', true]]) {
  let V; try { V = variant(idb); } catch (e) { await T(label + ': ran', () => { throw new Error(String(e.stdout || e.message).slice(-600)); }); continue; }
  for (const r of V.rows) await T(label + ': ' + r.n, () => assert(r.ok, r.m));
}
console.log('\n30·pre-ship-h1: ' + pass + ' pass, ' + fail + ' fail');
process.exit(fail ? 1 : 0);

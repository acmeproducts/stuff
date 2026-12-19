#!/usr/bin/env node
/* 30·pre-ship-h1 assembler — LIVE HOTFIX, COMPLETE KEY SETS (§7.27; owner 2026-12-19: "I don't mean it next I mean it live").
   Input (sha-checked; read through the accepted-bytes loader once the page is a forwarder): the ACCEPTED 30·pre-ship page.
   Outputs, in talkbridge-app/ (nothing hand-written; no accepted file touched):
     bridge-turn30-pre-ship-h1.html              = the accepted page + its identity edits + KC-1 appended
     tb-manifest-turn30-pre-ship-h1.webmanifest  = the accepted Android manifest, starting THIS page (one app id for every stage)
     tb-manifest-turn30-pre-ship-h1-ios.webmanifest = the accepted iPhone manifest, unchanged in content
   The worker is the accepted tb-sw5.js, unchanged. The relay is unchanged (v6.17). */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
export const FOLDER = 'talkbridge-app';
export const BASE_PAGE = FOLDER + '/bridge-turn30-pre-ship.html';
export const BASE_PAGE_SHA256 = '4dddf3c35284dfc59e6681f7eb97e314f793bb5a9a144efb51d167b91f703c60';
export const BASE_MANIFEST = FOLDER + '/tb-manifest-turn30-pre-ship.webmanifest';
export const BASE_MANIFEST_IOS = FOLDER + '/tb-manifest-turn30-pre-ship-ios.webmanifest';
export const PARTS = ['kc1-key-sets'].map((p) => 'talkbridge/parts/' + p + '.js');
export const STAGE_PAGE = 'bridge-turn30-pre-ship-h1.html';
export const STAGE_TAG = 'turn30-pre-ship-h1';
export const BUILT = '2026-12-19';
export const MANIFEST_NAME = 'tb-manifest-turn30-pre-ship-h1.webmanifest';
export const MANIFEST_IOS_NAME = 'tb-manifest-turn30-pre-ship-h1-ios.webmanifest';
export const OUT = { page: FOLDER + '/' + STAGE_PAGE, manifest: FOLDER + '/' + MANIFEST_NAME, manifestIos: FOLDER + '/' + MANIFEST_IOS_NAME };
export const PART_DECL = [
  { file: PARTS[0], prefix: 'kc_', wraps: ['CALL.keys', 'writeGrantedCredentials', 'enterRoom', 'relaySend', 'openS3', 'encInv'], symbols: ['KC', 'kcLog', 'KC_L10N', 'kcTrim', 'kcOwn', 'kcGrant', 'kcLink', 'kcAny', 'kcFull', 'kcCreateSet', 'kcUseSet', 'kcBlock', '_kcKeys', '_kcWrite', '_kcEnter', '_kcSend', '_kcOpenS3', '_kcEnc', 'kcInit'], markers: ['kc_set', 'kc_grant_replaced', 'kc_grant_kept', 'kc_create_blocked', 'kc_link_keys', 'kc_failed'] }
];
export const TAIL = '\n</script>\n</body>\n</html>';
export const IDENTITY = [
  { id: 'I-manifest', n: 2, find: "'tb-manifest-turn30-pre-ship-ios.webmanifest' : 'tb-manifest-turn30-pre-ship.webmanifest'", replace: "'" + MANIFEST_IOS_NAME + "' : '" + MANIFEST_NAME + "'" },
  { id: 'I-build', n: 1, find: "log('build', { c: 'turn30-pre-ship-c1', file: 'talkbridge-app/bridge-turn30-pre-ship.html', built: '2026-11-11' }, 'ok');", replace: "log('build', { c: '" + STAGE_TAG + "', file: 'talkbridge-app/" + STAGE_PAGE + "', built: '" + BUILT + "' }, 'ok');" }
];
export function basePage() { const b = fs.readFileSync(path.join(root, BASE_PAGE)); if (sha(b) !== BASE_PAGE_SHA256) throw new Error('assemble-30h: ' + BASE_PAGE + ' is not the accepted 30·pre-ship page (' + sha(b).slice(0, 12) + ') — run under the accepted-bytes loader'); return b.toString('utf8'); }
export function applyIdentity(out) {
  for (const r of IDENTITY) {
    const n = out.split(r.find).length - 1;
    if (n !== r.n) throw new Error('assemble-30h: identity ' + r.id + ' finds its text ' + n + ' times (must be ' + r.n + ')');
    out = out.split(r.find).join(r.replace);
  }
  return out;
}
export function partTexts(opts) { opts = opts || {}; return PARTS.map((f) => (opts.parts && opts.parts[f] != null) ? opts.parts[f] : fs.readFileSync(path.join(root, f), 'utf8')); }
export function assemblePage(opts) {
  let out = basePage();
  if (!out.endsWith(TAIL)) throw new Error('assemble-30h: unexpected baseline tail');
  out = applyIdentity(out);
  return out.slice(0, -TAIL.length) + partTexts(opts).map((p) => '\n\n' + p).join('') + TAIL;
}
export function assembleManifests() {
  const c = JSON.parse(fs.readFileSync(path.join(root, BASE_MANIFEST), 'utf8'));
  c.start_url = './' + STAGE_PAGE;
  return { chrome: JSON.stringify(c, null, 2) + '\n', ios: fs.readFileSync(path.join(root, BASE_MANIFEST_IOS), 'utf8') };
}
export function assembleAll(opts) { const m = assembleManifests(); return { [OUT.page]: assemblePage(opts), [OUT.manifest]: m.chrome, [OUT.manifestIos]: m.ios }; }

if (process.argv[1] && process.argv[1].endsWith('assemble-30h.mjs')) {
  let files; try { files = assembleAll(); } catch (e) { console.error(e.message); process.exit(1); }
  if (process.argv.includes('--check')) {
    let bad = 0;
    for (const [f, c] of Object.entries(files)) { const p = path.join(root, f); if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== c) { console.error('assemble-30h --check: ' + f + ' is not the assembled output'); bad++; } }
    if (bad) process.exit(1);
    console.log('verified ' + Object.keys(files).length + ' files · ' + STAGE_PAGE + ' sha256=' + sha(Buffer.from(files[OUT.page])));
  } else {
    for (const [f, c] of Object.entries(files)) fs.writeFileSync(path.join(root, f), c);
    console.log('wrote ' + Object.keys(files).length + ' files to ' + FOLDER + '/ · ' + STAGE_PAGE + ' sha256=' + sha(Buffer.from(files[OUT.page])));
  }
}

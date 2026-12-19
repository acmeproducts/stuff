#!/usr/bin/env node
/* KC-1 mutation gate (§7.27): each mutation breaks one rule in a copy of the part, assembled into the hotfix; the NAMED test must
   fail. Behaviour by harness-kc1-browser.mjs (real Chromium), structure by harness-30h.mjs. Nothing on disk changes.
   Run under the accepted-bytes loader. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { assemblePage, PARTS } from './assemble-30h.mjs';
const FILE = PARTS[0];
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('mutation text found ' + n + 'x: ' + a.slice(0, 70)); return s.replace(a, () => b); };
const M = [
  { by: 'browser', catches: 'KC1', name: 'the first non-empty set wins (a partial own set hides a complete grant)', m: (s) => once(s, '  for (i = 0; i < order.length && !pick; i++) if (kcFull(order[i][1])) pick = order[i];\n', '') },
  { by: 'browser', catches: 'KC2', name: 'a link in memory wins in a room this device created', m: (s) => once(s, "(room && room.role === 'creator')", 'false') },
  { by: 'browser', catches: 'KC5', name: 'a creator-rights link writes only the keys it carries (a stale key survives)', m: (s) => once(s, '    [GK.dg, GK.tid, GK.tok].forEach(function (k) { localStorage.removeItem(k); });\n', '') },
  { by: 'browser', catches: 'KC6', name: 'a re-sent creator-rights link for a known room is not applied', m: (s) => once(s, "if (p && p.g === 1 && p.r === id && r && r.role !== 'creator' && KC.applied !== p) writeGrantedCredentials(p, p.r);", '0;') },
  { by: 'browser', catches: 'KC7', name: 'a grant-restore from another room overwrites the held grant', m: (s) => once(s, 'if (rec && rec.room !== roomId) {', 'if (false) {') },
  { by: 'browser', catches: 'KC8', name: 'a grant-restore is sent as built (a mixed set)', m: (s) => once(s, "if (m && m.type === 'grant-restore') {", 'if (false) {') },
  { by: 'browser', catches: 'KC9', name: 'the create sheet opens without all three keys', m: (s) => once(s, "  if (!kcCreateSet()) { kcBlock('sheet'); return; }\n", '') },
  { by: 'browser', catches: 'KC10', name: 'a grantee is told to add keys (the owner message)', m: (s) => once(s, "if (!kcAny(own) && grantRecord()) { toast(l10n('kc_need_link'), 5000); return; }", '') },
  { by: 'browser', catches: 'KC12', name: 'the Create button is not guarded', m: (s) => once(s, '      if (!t || kcCreateSet()) return;', '      return;') },
  { by: 'browser', catches: 'KC13', name: 'links carry the payload as built (own keys only)', m: (s) => once(s, "var s = carry ? kcUseSet() : kcCreateSet();", 'var s = carry ? kcUseSet() : null;') },
  { by: 'browser', catches: 'KC14', name: 'the carry of a joined room writes the create set, not the set in use', m: (s) => once(s, "var s = carry ? kcUseSet() : kcCreateSet();", 'var s = kcCreateSet() || (carry ? kcUseSet() : null);') },
  { by: 'node', catches: 'B1', name: 'something else is appended to the hotfix', m: (s) => s, page: (h) => h.replace(/\n<\/script>\n<\/body>\n<\/html>$/, '\nvar extra = 1;\n</script>\n</body>\n</html>') }
];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbkcm-'));
let caught = 0, missed = 0;
for (let i = 0; i < M.length; i++) {
  const m = M[i]; let p, page;
  try { p = m.m(fs.readFileSync(FILE, 'utf8')); page = assemblePage({ parts: { [FILE]: p } }); if (m.page) page = m.page(page); } catch (e) { console.log('MISS  mutation did not apply: ' + m.name + ' — ' + e.message); missed++; continue; }
  const pf = path.join(dir, 'page-' + i + '.html'), tf = path.join(dir, 'part-' + i + '.js'); fs.writeFileSync(pf, page); fs.writeFileSync(tf, p);
  let out = '', exit = 0;
  try {
    out = m.by === 'browser'
      ? execFileSync('node', ['talkbridge/build/harness-kc1-browser.mjs', '--page', pf, '--quiet'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 })
      : execFileSync('node', ['talkbridge/build/harness-30h.mjs', '--quiet'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TB_30H_PAGE: pf, TB_30H_PARTS: JSON.stringify({ [FILE]: tf }) }, timeout: 1800000 });
  } catch (e) { exit = e.status || 1; out = (e.stdout || '') + (e.stderr || ''); }
  const named = out.split('\n').some((l) => l.startsWith('FAIL  ' + m.catches + ' '));
  if (exit !== 0 && named) { console.log('  ok  [' + m.catches + '] catches: ' + m.name); caught++; }
  else { console.log('MISS  [' + m.catches + '] did NOT catch: ' + m.name + (exit === 0 ? ' (suite stayed green)' : ' (other: ' + out.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(6, 40)).join(' | ') + ')')); missed++; }
}
fs.rmSync(dir, { recursive: true, force: true });
console.log('\nKC-1 mutations ' + caught + '/' + (caught + missed) + ' caught, ' + missed + ' missed');
process.exit(missed ? 1 : 0);

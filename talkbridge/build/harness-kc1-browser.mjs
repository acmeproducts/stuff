#!/usr/bin/env node
/* KC-1 browser gate — THE KEYS AS ONE COMPLETE SET (§7.27), in REAL Chromium over a local http origin; the relay is never reached.
   Runs on the live hotfix (default) or any page carrying KC-1 (30·ship c6): --page <html> --as <talkbridge-app/<file>.html>.
   Usage: node talkbridge/build/harness-kc1-browser.mjs [--page <html>] [--as <path>] [--quiet] */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2); const quiet = args.includes('--quiet');
const arg = (k) => (args.indexOf(k) >= 0 ? args[args.indexOf(k) + 1] : null);
const AS = arg('--as') || process.env.TB_KC_AS || 'talkbridge-app/bridge-turn30-pre-ship-h1.html';
const STAGE = '/stuff/' + AS;
const html = fs.readFileSync(arg('--page') || process.env.TB_KC_PAGE || path.join(root, AS), 'utf8');
const CHROME = process.env.TB_CHROME || (() => { const base = '/opt/pw-browsers'; try { const d = fs.readdirSync(base).filter((x) => /^chromium-\d+$/.test(x)).sort().pop(); if (d) { for (const sub of ['chrome-linux', 'chrome-linux64']) { const c = path.join(base, d, sub, 'chrome'); if (fs.existsSync(c)) return c; } } } catch (_) {} return undefined; })();
const pw = process.env.TB_PLAYWRIGHT || path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright', 'index.mjs');
const { chromium } = await import(pw);
const server = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === STAGE) { s.writeHead(200, { 'Content-Type': 'text/html' }); s.end(html); return; }
  const f = path.join(root, u.pathname.replace(/^\/stuff\//, ''));
  if (u.pathname.startsWith('/stuff/') && fs.existsSync(f) && fs.statSync(f).isFile()) { s.writeHead(200); s.end(fs.readFileSync(f)); return; }
  s.writeHead(404); s.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = 'http://127.0.0.1:' + server.address().port;
let pass = 0, fail = 0;
const T = async (n, f) => { try { await f(); pass++; if (!quiet) console.log('  ok  ' + n); } catch (e) { fail++; console.log('FAIL  ' + n + ' — ' + ((e && e.message) || e)); } };
const ok = (c, m) => { if (!c) throw new Error(m); };
const ROOMS = [
  { id: 'room-own', role: 'creator', title: 'Mine', partnerName: 'Bo', myLang: 'en', theirLang: 'th', myName: 'Ann', joined: true, createdAt: 1, lastAt: 3, unread: 0 },
  { id: 'room-join', role: 'joiner', title: 'Theirs', partnerName: 'Cy', myLang: 'en', theirLang: 'es', myName: 'Ann', joined: true, createdAt: 1, lastAt: 2, unread: 0 },
  { id: 'room-grant', role: 'joiner', title: 'Granted', partnerName: 'Di', myLang: 'th', theirLang: 'en', myName: 'Ann', joined: true, createdAt: 1, lastAt: 1, unread: 0 }];
const SEED = { 'tba_rooms': JSON.stringify(ROOMS), 'tba_user': JSON.stringify({ name: 'Ann', lang: 'en', langFrom: 'setting' }), 'tb_dev': 'aaaa1111-0000-4000-8000-000000000001' };
const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Los_Angeles', locale: 'en-US' });
await ctx.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith(ORIGIN)) return r.continue(); return r.fulfill({ status: 503, body: '' }); });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem('__seeded')) { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('__seeded', '1'); } }, SEED);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(ORIGIN + STAGE);
await p.waitForFunction(() => typeof window.kcUseSet === 'function' && window.TS && TS.mode !== 'loading', null, { timeout: 20000 });
await p.waitForTimeout(300);

const R = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const LS = localStorage, O = {};
  const own = (dg, tid, tok) => { ['tb_dg_key', 'tb_cf_tid', 'tb_cf_tok'].forEach((k, i) => { const v = [dg, tid, tok][i]; if (v) LS.setItem(k, v); else LS.removeItem(k); }); };
  const grant = (room, dg, tid, tok, exp) => { if (!room) { [GK.record, GK.dg, GK.tid, GK.tok].forEach((k) => LS.removeItem(k)); return; } LS.setItem(GK.record, JSON.stringify({ room: room, expires: exp || Date.now() + 86400000, at: Date.now() })); [[GK.dg, dg], [GK.tid, tid], [GK.tok, tok]].forEach(([k, v]) => { if (v) LS.setItem(k, v); else LS.removeItem(k); }); };
  const keysIn = (url) => { const d = decInv(String(url).split('#j=')[1]); return d ? { k: d.k, tid: d.tid, tok: d.tok } : null; };
  const toastText = () => ($('toast') || {}).textContent || '';
  const shown = (id) => !!($(id) && $(id).classList.contains('show'));
  enterRoom('room-own'); await wait(60);
  /* (a) sets, never mixed */
  own('dg-own', '', ''); grant('room-grant', 'dg-g', 'tid-g', 'tok-g'); S.joinerKeys = null;
  O.partOwnFullGrant = CALL.keys();
  own('dg-own', 'tid-own', 'tok-own'); S.joinerKeys = { k: 'dg-mem', tid: 'tid-mem', tok: 'tok-mem' };
  O.ownRoomMem = CALL.keys();
  enterRoom('room-join'); await wait(60);
  S.joinerKeys = { k: 'dg-mem', tid: 'tid-mem', tok: 'tok-mem' }; O.joinRoomFullMem = CALL.keys();
  S.joinerKeys = { k: 'dg-mem', tid: '', tok: '' }; O.joinRoomPartMem = CALL.keys();
  own('', '', ''); grant(null); S.joinerKeys = { k: 'dg-mem', tid: '', tok: '' }; O.onlyPartMem = CALL.keys();
  /* (b) a creator-rights link replaces the whole granted set */
  grant('room-grant', 'dg-old', 'tid-old', 'tok-old');
  writeGrantedCredentials({ r: 'room-grant', g: 1, k: 'dg-new', tid: 'tid-new' }, 'room-grant');
  O.replaced = { dg: LS.getItem(GK.dg), tid: LS.getItem(GK.tid), tok: LS.getItem(GK.tok) };
  /* the same link opened again for a room this phone already has (boot enters it without joinRoom) */
  grant('room-grant', 'dg-old', 'tid-old', 'tok-old');
  S.invitePayload = { r: 'room-grant', g: 1, k: 'dg-2', tid: 'tid-2', tok: 'tok-2', exp: Date.now() + 86400000 };
  enterRoom('room-grant'); await wait(60); S.invitePayload = null;
  O.reopened = { dg: LS.getItem(GK.dg), tid: LS.getItem(GK.tid), tok: LS.getItem(GK.tok) };
  /* the relay's grant-restore: another room's is ignored; the held grant's own room replaces it whole */
  grant('room-grant', 'dg-held', 'tid-held', 'tok-held');
  writeGrantedCredentials({ type: 'grant-restore', room: 'room-other', k: 'dg-x', tid: '', tok: '' }, 'room-other');
  O.restoreOther = { dg: LS.getItem(GK.dg), tid: LS.getItem(GK.tid) };
  writeGrantedCredentials({ type: 'grant-restore', room: 'room-grant', k: 'dg-r', tid: 'tid-r', tok: 'tok-r' }, 'room-grant');
  O.restoreSame = { dg: LS.getItem(GK.dg), tid: LS.getItem(GK.tid), tok: LS.getItem(GK.tok) };
  /* a grant-restore this device sends carries its complete create set */
  own('dg-own', 'tid-own', 'tok-own'); grant(null);
  const msg = { type: 'grant-restore', room: 'room-own', k: 'dg-own', tid: '', tok: 'x' }; try { relaySend(msg); } catch (_) {}
  O.restoreSent = { k: msg.k, tid: msg.tid, tok: msg.tok };
  /* (c) no room without all three */
  enterRoom('room-own'); await wait(60);
  ['m-s3', 'm-s11'].forEach((id) => $(id) && $(id).classList.remove('show'));
  own('dg-own', '', ''); grant(null); S.joinerKeys = null;
  openS3(); await wait(30); O.blockOwner = { s3: shown('m-s3'), s11: shown('m-s11'), toast: toastText() };
  ['m-s3', 'm-s11'].forEach((id) => $(id) && $(id).classList.remove('show'));
  own('', '', ''); grant('room-grant', 'dg-g', '', '');
  openS3(); await wait(30); O.blockGrantee = { s3: shown('m-s3'), s11: shown('m-s11'), toast: toastText() };
  ['m-s3', 'm-s11'].forEach((id) => $(id) && $(id).classList.remove('show'));
  own('dg-own', 'tid-own', 'tok-own'); grant(null);
  openS3(); await wait(30); O.allowOwn = shown('m-s3'); $('m-s3').classList.remove('show');
  own('', '', ''); grant('room-grant', 'dg-g', 'tid-g', 'tok-g');
  openS3(); await wait(30); O.allowGrant = shown('m-s3');
  /* the sheet open, then a key goes: its Create button creates nothing */
  const n0 = S.rooms.length; grant('room-grant', 'dg-g', '', ''); $('s3-ok').click(); await wait(60);
  O.okBlocked = { rooms: S.rooms.length - n0, s3: shown('m-s3'), toast: toastText() };
  ['m-s3', 'm-s11'].forEach((id) => $(id) && $(id).classList.remove('show'));
  /* (d) links carry the complete set */
  own('dg-own', '', ''); grant('room-grant', 'dg-g', 'tid-g', 'tok-g');
  O.invGrantSet = keysIn(invUrl(roomById('room-own')));
  own('dg-own', 'tid-own', 'tok-own'); grant(null);
  O.invOwnSet = keysIn(invUrl(roomById('room-own')));
  O.devOwnRoom = keysIn(linkDeviceUrl(roomById('room-own')));
  enterRoom('room-join'); await wait(60);
  own('dg-own', 'tid-own', 'tok-own'); grant(null); S.joinerKeys = { k: 'dg-mem', tid: 'tid-mem', tok: 'tok-mem' };
  O.carryJoined = keysIn(linkDeviceUrl(roomById('room-join'))); O.inUse = CALL.keys();
  O.kcLogs = (window.debugLog || []).filter((l) => /^kc_/.test(l.ev)).map((l) => l.ev);
  return O;
});
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
await T('KC1 a partial own set never hides a complete grant: the call uses the grant\'s three keys', () => ok(eq(R.partOwnFullGrant, { dg: 'dg-g', tid: 'tid-g', tok: 'tok-g' }), JSON.stringify(R.partOwnFullGrant)));
await T('KC2 in a room this device created, its own complete set wins over a complete link set in memory', () => ok(eq(R.ownRoomMem, { dg: 'dg-own', tid: 'tid-own', tok: 'tok-own' }), JSON.stringify(R.ownRoomMem)));
await T('KC3 in a joined room the link\'s complete set wins; a partial link set loses to a complete own set — whole, never mixed', () => ok(eq(R.joinRoomFullMem, { dg: 'dg-mem', tid: 'tid-mem', tok: 'tok-mem' }) && eq(R.joinRoomPartMem, { dg: 'dg-own', tid: 'tid-own', tok: 'tok-own' }), JSON.stringify([R.joinRoomFullMem, R.joinRoomPartMem])));
await T('KC4 with no complete set anywhere, the first non-empty set is used whole (its missing keys stay missing)', () => ok(eq(R.onlyPartMem, { dg: 'dg-mem', tid: '', tok: '' }), JSON.stringify(R.onlyPartMem)));
await T('KC5 a creator-rights link replaces the whole granted set — a key it lacks is removed', () => ok(R.replaced.dg === 'dg-new' && R.replaced.tid === 'tid-new' && R.replaced.tok === null, JSON.stringify(R.replaced)));
await T('KC6 the same kind of link opened again for a room this phone already has still replaces the set', () => ok(eq(R.reopened, { dg: 'dg-2', tid: 'tid-2', tok: 'tok-2' }), JSON.stringify(R.reopened)));
await T('KC7 a grant-restore for another room is ignored; one for the held grant\'s room replaces it whole', () => ok(R.restoreOther.dg === 'dg-held' && R.restoreOther.tid === 'tid-held' && eq(R.restoreSame, { dg: 'dg-r', tid: 'tid-r', tok: 'tok-r' }), JSON.stringify([R.restoreOther, R.restoreSame])));
await T('KC8 a grant-restore this device sends carries its complete set', () => ok(eq(R.restoreSent, { k: 'dg-own', tid: 'tid-own', tok: 'tok-own' }), JSON.stringify(R.restoreSent)));
await T('KC9 an owner without all three keys cannot open the create sheet: told to add the three keys, the keys sheet opens', () => ok(!R.blockOwner.s3 && R.blockOwner.s11 && /Deepgram key, TURN token ID and TURN API token/.test(R.blockOwner.toast), JSON.stringify(R.blockOwner)));
await T('KC10 a grantee with an incomplete grant cannot create: told to ask for a new link (no keys sheet)', () => ok(!R.blockGrantee.s3 && !R.blockGrantee.s11 && /ask the person who invited you for a new link/.test(R.blockGrantee.toast), JSON.stringify(R.blockGrantee)));
await T('KC11 a complete own set, or a complete unexpired grant, opens the create sheet', () => ok(R.allowOwn && R.allowGrant, JSON.stringify([R.allowOwn, R.allowGrant])));
await T('KC12 the sheet already open when a key goes: Create creates nothing, the sheet closes, the reason is shown', () => ok(R.okBlocked.rooms === 0 && !R.okBlocked.s3 && /new link|TURN/.test(R.okBlocked.toast), JSON.stringify(R.okBlocked)));
await T('KC13 an invite carries the complete set this device creates with (own; else the grant), never a mix', () => ok(eq(R.invGrantSet, { k: 'dg-g', tid: 'tid-g', tok: 'tok-g' }) && eq(R.invOwnSet, { k: 'dg-own', tid: 'tid-own', tok: 'tok-own' }) && eq(R.devOwnRoom, { k: 'dg-own', tid: 'tid-own', tok: 'tok-own' }), JSON.stringify([R.invGrantSet, R.invOwnSet, R.devOwnRoom])));
await T('KC14 the carry of a joined room writes exactly the set in use — the link\'s, not this device\'s own (the joiner\'s keys ride the address, G66)', () => ok(R.carryJoined && R.carryJoined.k === R.inUse.dg && R.carryJoined.tid === R.inUse.tid && R.carryJoined.tok === R.inUse.tok && R.inUse.dg === 'dg-mem', JSON.stringify([R.carryJoined, R.inUse])));
await T('KC15 the part logs its own markers (set, grant_replaced, grant_kept, create_blocked, link_keys)', () => ok(['kc_set', 'kc_grant_replaced', 'kc_grant_kept', 'kc_create_blocked', 'kc_link_keys'].every((m) => R.kcLogs.includes(m)), R.kcLogs.join(',')));
await T('X no uncaught page error in the whole run', () => ok(errs.length === 0, errs.join(' | ').slice(0, 600)));
await browser.close(); server.close();
console.log('\nKC-1 browser (' + AS + '): ' + pass + ' pass, ' + fail + ' fail');
process.exit(fail ? 1 : 0);

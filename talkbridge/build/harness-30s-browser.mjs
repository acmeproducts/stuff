#!/usr/bin/env node
/* 30·ship browser gate — the seven fixes (§7.25) in REAL Chromium (Playwright, the machine's global install; TB_PLAYWRIGHT overrides)
   over a local http origin; the relay is never reached. The clock's zone is pinned (America/Los_Angeles). One phone, three rooms.
   Usage: node talkbridge/build/harness-30s-browser.mjs [--page <html>] [--quiet] */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { STAGE_TAG, BUILT } from './assemble-30s.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2); const quiet = args.includes('--quiet');
const pageArg = args.indexOf('--page') >= 0 ? args[args.indexOf('--page') + 1] : (process.env.TB_30S_PAGE || null);
const STAGE = '/stuff/talkbridge-app/bridge-turn30-ship.html';
const html = fs.readFileSync(pageArg || path.join(root, 'talkbridge-app/bridge-turn30-ship.html'), 'utf8');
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
const ORIGIN = 'http://127.0.0.1:' + server.address().port, URL0 = ORIGIN + STAGE;

let pass = 0, fail = 0;
const T = async (n, f) => { try { await f(); pass++; if (!quiet) console.log('  ok  ' + n); } catch (e) { fail++; console.log('FAIL  ' + n + ' — ' + ((e && e.message) || e)); } };
const ok = (c, m) => { if (!c) throw new Error(m); };

const ROOMS = [
  { id: 'room-1', role: 'creator', title: 'One', partnerName: 'Bo', myLang: 'en', theirLang: 'th', myName: 'Ann', joined: true, createdAt: 1, lastAt: 3, unread: 0 },
  { id: 'room-2', role: 'creator', title: 'Two', partnerName: 'Cy', myLang: 'en', theirLang: 'es', myName: 'Ann', joined: true, createdAt: 1, lastAt: 2, unread: 0, muted: true },
  { id: 'room-3', role: 'creator', title: 'Three', partnerName: 'Di', myLang: 'en', theirLang: 'ja', myName: 'Ann', joined: true, createdAt: 1, lastAt: 1, unread: 0 }];
const SEED = { 'tba_rooms': JSON.stringify(ROOMS), 'tba_user': JSON.stringify({ name: 'Ann', lang: 'en', langFrom: 'setting' }), 'tb_dev': 'aaaa1111-0000-4000-8000-000000000001' };
const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Los_Angeles', locale: 'en-US' });
await ctx.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith(ORIGIN)) return r.continue(); return r.fulfill({ status: 503, body: '' }); });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem('__seeded')) { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('__seeded', '1'); } }, SEED);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(URL0);
await p.waitForFunction(() => window.TS && TS.mode !== 'loading' && window.BL && BL.applied > 0, null, { timeout: 20000 });
await p.waitForTimeout(300);
const logs = (re) => p.evaluate((src) => (window.debugLog || []).filter((l) => new RegExp(src).test(l.ev)).map((l) => ({ ev: l.ev, d: l.d })), re.source);
const R = {};

/* BL-1 */
R.bl = await p.evaluate(async () => {
  const o = { stage: window.TB_STAGE, version: VERSION, info: BUILD_INFO };
  $('m-s13').classList.add('show'); await new Promise((r) => setTimeout(r, 50)); o.footer = ($('s13-build') || {}).textContent; $('m-s13').classList.remove('show');
  openS11(); o.keys = $('build-info').textContent; $('m-s11').classList.remove('show');
  return o;
});
await T('BL1 the build record is the stage\'s; VERSION and BUILD_INFO read it', () => ok(R.bl.stage.c === STAGE_TAG && R.bl.version === STAGE_TAG && R.bl.info.release === STAGE_TAG && R.bl.info.builtAt === R.bl.stage.at, JSON.stringify(R.bl)));
await T('BL2 the settings footer shows the stage after the old painter ran (not turn27)', () => ok(R.bl.footer === STAGE_TAG + ' · built ' + BUILT, R.bl.footer));
await T('BL3 the keys sheet shows the stage and its build day (the build\'s own day in Los Angeles, not the day before)', () => ok(R.bl.keys.startsWith(STAGE_TAG + ' · built ') && new RegExp('\\b0?' + Number(BUILT.slice(8)) + '\\b').test(R.bl.keys.slice((STAGE_TAG + ' · built ').length)) && !/turn23/.test(R.bl.keys), R.bl.keys));

/* MC-1 */
R.mc = await p.evaluate(() => {
  openPanel();
  const c2 = document.querySelector('#left-panel .rc2[data-room="room-2"]'), c3 = document.querySelector('#left-panel .rc2[data-room="room-3"]');
  const o = { mutedX: c2 ? c2.querySelectorAll('[data-del]').length : -1, bellInName: !!(c2 && c2.querySelector('.rc2-name > .rc2-mute')), bellAfter: !!(c2 && c2.querySelector('.rc2-name > .rc2-mute') && c2.querySelector('.rc2-name > .rc2-mute').previousElementSibling && /rc2-n[tm]/.test(c2.querySelector('.rc2-name > .rc2-mute').previousElementSibling.className)),
    corner: c2 ? c2.querySelectorAll('.rc2-bell').length : -1, plainMute: c3 ? c3.querySelectorAll('.rc2-mute').length : -1, plainX: c3 ? c3.querySelectorAll('[data-del]').length : -1,
    same: roomCardHtmlCore(roomById('room-3'), 'panel') === _mcCard(roomById('room-3'), 'panel'), aria: c2 && c2.querySelector('.rc2-mute') ? c2.querySelector('.rc2-mute').getAttribute('aria-hidden') : null };
  const x2 = c2 && c2.querySelector('[data-del]'); if (x2) x2.click(); o.deleted = !!roomById('room-2').deletedAt;
  const r2 = roomById('room-2'); delete r2.deletedAt; r2.sendLocked = false; saveRooms(); closePanel();
  return o;
});
await T('MC1 a muted room\'s card keeps its X; the bell sits directly AFTER the name (aria-hidden); no corner bell', () => ok(R.mc.mutedX === 1 && R.mc.bellInName && R.mc.bellAfter && R.mc.corner === 0 && R.mc.aria === 'true', JSON.stringify(R.mc)));
await T('MC2 an unmuted card is the original\'s output, byte for byte, with its X and no bell', () => ok(R.mc.same && R.mc.plainMute === 0 && R.mc.plainX === 1, JSON.stringify(R.mc)));
await T('MC3 the X on a muted room\'s card deletes it (to the bin)', () => ok(R.mc.deleted, JSON.stringify(R.mc)));

/* CI-1 */
R.ci = await p.evaluate(() => {
  const cam = $('rb-cam'), mic = $('rb-mic'), d = (el, sel) => { const x = el && el.querySelector(sel); return x ? getComputedStyle(x).display : 'missing'; };
  cam.classList.add('off'); mic.classList.add('off');
  const o = { offBody: d(cam, '.cam-fill'), offSlash: d(cam, '.cam-slash'), micFill: d(mic, '.mic-fill') };
  cam.classList.remove('off'); mic.classList.remove('off'); o.onBody = d(cam, '.cam-fill'); o.onSlash = d(cam, '.cam-slash');
  return o;
});
await T('CI1 camera off: the body AND the slash are drawn; camera on: the body, no slash', () => ok(R.ci.offBody !== 'none' && R.ci.offBody !== 'missing' && R.ci.offSlash !== 'none' && R.ci.onBody !== 'none' && R.ci.onSlash === 'none', JSON.stringify(R.ci)));
await T('CI2 the microphone is untouched: off still hides its level fill', () => ok(R.ci.micFill === 'none' || R.ci.micFill === 'missing', JSON.stringify(R.ci)));

/* RL-1 */
R.rl = await p.evaluate(async () => {
  const sent = [], rec = []; let buzz = [];
  window._rlSend = function (room, m) { sent.push({ room: room, type: m.type, ids: m.ids }); return true; };
  window._rlReceipts = function () { rec.push(1); };
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (ms) { buzz.push(ms); return true; } });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const of = (room, type) => sent.filter((x) => x.room === room && x.type === type).length;
  enterRoom('room-3'); await wait(60); cr3State.attended = true; RL.lastBuzz = 0; RL.pending = {};
  const o = {};
  sent.length = 0; rec.length = 0;
  cr3Send('room-3', { type: 'ev-seen', ids: ['e1'] }); o.closedSeen = of('room-3', 'ev-seen');
  openPanel(); closePanel(); await wait(40); sent.length = 0;
  cr3Send('room-3', { type: 'ev-seen', ids: ['e0'] }); o.emptyRail = of('room-3', 'ev-seen') === 1 && !RL.pending['room-3'];
  openPanel(); sent.length = 0; rec.length = 0; buzz = [];
  o.ret = cr3Send('room-3', { type: 'ev-seen', ids: ['e2'] }); cr3Send('room-3', { type: 'ev-seen', ids: ['e3'] });
  cr3Send('room-3', { type: 'ev-open' }); cr3Send('room-1', { type: 'ev-seen', ids: ['o1'] }); sendReadReceipts();
  o.held = of('room-3', 'ev-seen'); o.sync = of('room-3', 'events-sync'); o.openWhile = of('room-3', 'ev-open'); o.other = of('room-1', 'ev-seen'); o.recWhile = rec.length; o.buzz = buzz.slice();
  o.pending = !!RL.pending['room-3'];
  sent.length = 0; rec.length = 0;
  $('left-scrim').click(); await wait(60);
  o.afterClose = { open: of('room-3', 'ev-open'), rec: rec.length, panel: S.panelOpen, pending: !!RL.pending['room-3'] };
  buzz = []; cr3Send('room-3', { type: 'ev-seen', ids: ['e4'] }); sendReadReceipts(); cr3Send('room-3', { type: 'ev-open' });
  o.closedPending = { seen: of('room-3', 'ev-seen'), open: of('room-3', 'ev-open'), sync: of('room-3', 'events-sync'), rec: rec.length, buzz: buzz.length };
  /* the count from the relay's projection stays: on the rail card, and on the home card */
  cr3Apply('room-3', { proj: { chat: 3, voice: 0, video: 0 } }); openPanel();
  const rc = document.querySelector('#left-panel .rc2[data-room="room-3"] .rc2-n'); o.railCount = rc ? rc.textContent : null; closePanel(); await wait(40);
  exitToStart(); await wait(40); cr3Apply('room-3', { proj: { chat: 3, voice: 0, video: 0 } }); try { renderHome(); } catch (_) {}
  const hc = document.querySelector('.rc2[data-where="home"][data-room="room-3"] .rc2-n'); o.homeCount = hc ? hc.textContent : null; o.homeView = S.view;
  /* selected from home: the mark clears before the original, so its explicit open and the receipts are not held */
  sent.length = 0; rec.length = 0;
  const card = document.querySelector('.rc2[data-where="home"][data-room="room-3"]'); if (card) card.click(); await wait(60);
  o.homeSelect = { pending: !!RL.pending['room-3'], room: S.roomId, open: of('room-3', 'ev-open') + (cr3State.openPending['room-3'] ? 1 : 0) };
  sendReadReceipts(); o.homeSelect.rec = rec.length;
  /* selected while on screen (its rail card tapped): pending clears, the receipts go at once */
  openPanel(); cr3Send('room-3', { type: 'ev-seen', ids: ['e5'] }); closePanel(); await wait(40); rec.length = 0; sent.length = 0;
  o.beforeSelect = !!RL.pending['room-3'];
  openPanel(); const rcard = document.querySelector('#left-panel .rc2[data-room="room-3"]'); if (rcard) rcard.click(); await wait(60);
  o.railSelect = { pending: !!RL.pending['room-3'], rec: rec.length, open: of('room-3', 'ev-open') + (cr3State.openPending['room-3'] ? 1 : 0), panel: S.panelOpen };
  /* selected by a notification for the room on screen */
  openPanel(); cr3Send('room-3', { type: 'ev-seen', ids: ['e6'] }); closePanel(); await wait(40); rec.length = 0;
  cr3RouteEvent('room-3', 'e6', 'tap_warm'); await wait(40); o.routeSelect = { pending: !!RL.pending['room-3'], rec: rec.length };
  /* a projection while the rail is open marks it (a message that came while away) */
  openPanel(); RL.pending = {}; cr3Apply('room-3', { proj: { chat: 1, voice: 0, video: 0 } }); o.projMark = !!RL.pending['room-3']; closePanel(); await wait(40);
  RL.pending = {};
  /* closed by leaving the room: the old room stays pending and nothing is acknowledged for it */
  openPanel(); cr3Send('room-3', { type: 'ev-seen', ids: ['e7'] }); sent.length = 0; closePanel(); enterRoom('room-1'); await wait(60);
  o.leave = { open: of('room-3', 'ev-open'), pending: !!RL.pending['room-3'] };
  /* a muted room: held, but no buzz */
  RL.pending = {}; enterRoom('room-3'); await wait(40); roomById('room-3').muted = true; RL.lastBuzz = 0; buzz = []; openPanel(); cr3Send('room-3', { type: 'ev-seen', ids: ['m1'] }); o.mutedBuzz = buzz.length; roomById('room-3').muted = false; closePanel(); await wait(40);
  RL.pending = {}; cr3Apply('room-3', { proj: { chat: 0, voice: 0, video: 0 } });
  return o;
});
await T('RL1 rail closed: the room\'s ev-seen goes as today; a rail opened and closed with nothing arriving changes nothing', () => ok(R.rl.closedSeen === 1 && R.rl.emptyRail, JSON.stringify(R.rl)));
await T('RL2 rail open over the room: its ev-seen is held (twice) and the room marked pending, ev-open goes as events-sync, read receipts wait; another room\'s words pass', () => ok(R.rl.held === 0 && R.rl.ret === false && R.rl.pending && R.rl.sync === 1 && R.rl.openWhile === 0 && R.rl.recWhile === 0 && R.rl.other === 1, JSON.stringify(R.rl)));
await T('RL3 one 120 ms buzz for the arrivals (not one per message); none in a muted room', () => ok(R.rl.buzz.length === 1 && R.rl.buzz[0] === 120 && R.rl.mutedBuzz === 0, JSON.stringify(R.rl)));
await T('RL4 closing the rail acknowledges NOTHING; the room stays pending and keeps holding (rail closed: ev-seen, ev-open, receipts all held; no buzz)', () => ok(R.rl.afterClose.panel === false && R.rl.afterClose.open === 0 && R.rl.afterClose.rec === 0 && R.rl.afterClose.pending && R.rl.closedPending.seen === 0 && R.rl.closedPending.open === 0 && R.rl.closedPending.sync === 1 && R.rl.closedPending.rec === 0 && R.rl.closedPending.buzz === 0, JSON.stringify(R.rl)));
await T('RL5 the count stays: on the room\'s rail card and, at home, on the home card', () => ok(R.rl.railCount === '3' && R.rl.homeView !== 'room' && R.rl.homeCount === '3', JSON.stringify(R.rl)));
await T('RL6 SELECTED from home clears it: the room entered, its explicit open goes (or waits for the socket), the receipts are not held', () => ok(R.rl.homeSelect.pending === false && R.rl.homeSelect.room === 'room-3' && R.rl.homeSelect.open >= 1 && R.rl.homeSelect.rec >= 1, JSON.stringify(R.rl.homeSelect)));
await T('RL7 SELECTED by its rail card while on screen: pending clears and the receipts go at once (the read check)', () => ok(R.rl.beforeSelect && R.rl.railSelect.pending === false && R.rl.railSelect.rec >= 1 && R.rl.railSelect.open >= 1 && R.rl.railSelect.panel === false, JSON.stringify(R.rl.railSelect)));
await T('RL8 SELECTED by a notification for it: pending clears, the receipts go', () => ok(R.rl.routeSelect.pending === false && R.rl.routeSelect.rec >= 1, JSON.stringify(R.rl.routeSelect)));
await T('RL9 a projection showing the room waiting while the rail is open marks it pending (a message that came while away)', () => ok(R.rl.projMark, JSON.stringify(R.rl)));
await T('RL10 a rail closed by entering another room: the old room stays pending, nothing acknowledged for it', () => ok(R.rl.leave.open === 0 && R.rl.leave.pending, JSON.stringify(R.rl.leave)));

/* TN-1 */
R.tn = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const o = {};
  const r1 = roomById('room-1'), r2 = roomById('room-2'), t1 = r1.title, t2 = r2.title;
  r1.title = 'A very long room name for testing'; r2.title = '会议室名称非常非常长的房间'; saveRooms();
  o.cutLatin = tnCut(r1.title); o.cutCjk = tnCut(r2.title); o.fits = tnCut('Fourteen chars'); o.thai = tnCut('ห้องประชุมใหญ่มากๆ ของเรา');
  o.short = roomCardHtmlCore(roomById('room-3'), 'panel') === _tnCard(roomById('room-3'), 'panel');
  enterRoom('room-3'); await wait(40); openPanel();
  const c1 = document.querySelector('#left-panel .rc2[data-room="room-1"]'), c2 = document.querySelector('#left-panel .rc2[data-room="room-2"]');
  const nm = c1 && c1.querySelector('.rc2-nm'); o.span = nm ? nm.textContent : null; o.dir = nm ? nm.getAttribute('dir') : null;
  o.order2 = c2 ? Array.from(c2.querySelector('.rc2-name').children).map((x) => x.className) : [];
  if (nm) nm.click(); await wait(30); o.toast = $('toast').textContent; o.stayed = S.roomId; o.panel = S.panelOpen;
  const c3 = document.querySelector('#left-panel .rc2[data-room="room-3"] .rc2-name'); const c1b = document.querySelector('#left-panel .rc2[data-room="room-1"]');
  r1.title = t1; r2.title = t2; saveRooms(); closePanel(); await wait(30);
  openPanel(); const plain = document.querySelector('#left-panel .rc2[data-room="room-1"] .rc2-name'); if (plain) plain.click(); await wait(40); o.opened = S.roomId;
  closePanel(); enterRoom('room-3'); await wait(40);
  return o;
});
await T('TN1 a name over 14 units is cut at 13 and ends in "…" (Latin, CJK counted double, Thai not split); a name that fits is untouched', () => ok(R.tn.cutLatin === 'A very long r…' && R.tn.cutCjk === '会议室名称非…' && R.tn.fits === null && /…$/.test(R.tn.thai) && !/^[ัิ-ฺ็-๎]/.test(R.tn.thai.slice(-2)), JSON.stringify(R.tn)));
await T('TN2 the cut name is a span (dir=auto); the bell (and the key) sit directly after it; a card whose name fits is the original\'s output', () => ok(R.tn.span === 'A very long r…' && R.tn.dir === 'auto' && R.tn.order2.join(',') === 'rc2-nm,rc2-mute' && R.tn.short, JSON.stringify(R.tn)));
await T('TN3 a tap on a cut name shows the whole name and does not open the room; a tap on a name that fits opens it', () => ok(R.tn.toast === 'A very long room name for testing' && R.tn.stayed === 'room-3' && R.tn.panel === true && R.tn.opened === 'room-1', JSON.stringify(R.tn)));

/* RG-1 */
R.rg = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const closed = [];
  const fakeReg = { getNotifications: function (opt) { const all = [{ tag: 'tb-call-c-1', close: function () { closed.push(this.tag); } }, { tag: 'tb-other', close: function () { closed.push(this.tag); } }]; return Promise.resolve(opt && opt.tag ? all.filter((n) => n.tag === opt.tag) : all); } };
  try { Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve(fakeReg), addEventListener() {}, register() { return Promise.resolve(fakeReg); }, getRegistration() { return Promise.resolve(fakeReg); } } }); } catch (_) {}
  const reset = () => { try { clearTimeout(CALL.ringTimer); CALL.stopRing(); } catch (_) {} CALL.ringPending = null; $('ring-overlay').classList.remove('show'); };
  const ring = (id) => { CALL.onIncoming(roomById('room-3'), { type: 'call-start', kind: 'video', callId: id, name: 'Di' }); return !!CALL.ringPending; };
  enterRoom('room-3'); await wait(40); reset();
  const o = {};
  document.hasFocus = () => true; cr3State.attended = false; window.debugLog && (window.debugLog.length = 0);
  o.healRing = ring('c-1'); o.shown = $('ring-overlay').classList.contains('show'); await wait(80); o.closed = closed.slice(); reset();
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); cr3State.attended = false; o.hiddenRing = ring('c-2'); delete document.hidden; reset();
  document.hasFocus = () => false; cr3State.attended = false; o.blurRing = ring('c-3'); reset();
  document.hasFocus = () => true; cr3State.attended = true;
  openPanel(); $('drawer-s4b').classList.add('open'); $('m-s13').classList.add('show');
  o.menuRing = ring('c-4'); o.rail = S.panelOpen; o.drawer = $('drawer-s4b').classList.contains('open'); o.modal = $('m-s13').classList.contains('show'); reset();
  cr3State.attended = false; document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); o.inputHeal = cr3State.attended;
  return o;
});
R.rgLogs = await logs(/^rg_/);
await T('RG1 the flag stale (false) while the page is visible and focused: the ring screen presents; the check logged the UN-healed flag, then the heal', () => {
  const chk = R.rgLogs.find((l) => l.ev === 'rg_ring_check' && l.d.callId === 'c-1');
  ok(R.rg.healRing && R.rg.shown && chk && chk.d.flag === false && R.rgLogs.some((l) => l.ev === 'rg_healed' && l.d.why === 'ring_heal'), JSON.stringify(R.rg) + JSON.stringify(R.rgLogs.slice(0, 4)));
});
await T('RG2 the OS call card for that call is closed (by its tag only)', () => ok(R.rg.closed.length >= 1 && R.rg.closed.every((t) => t === 'tb-call-c-1'), JSON.stringify(R.rg.closed)));
await T('RG3 hidden: still deferred; not focused: still deferred (G23 unchanged)', () => ok(R.rg.hiddenRing === false && R.rg.blurRing === false, JSON.stringify(R.rg)));
await T('RG4 the ring closes the rail, the Customize drawer and an open sheet', () => ok(R.rg.menuRing && R.rg.rail === false && R.rg.drawer === false && R.rg.modal === false, JSON.stringify(R.rg)));
await T('RG5 a touch while the flag is false sets it (a touch is attention)', () => ok(R.rg.inputHeal === true, JSON.stringify(R.rg)));

/* RT-1 */
R.rt = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  enterRoom('room-3'); await wait(40);
  const hung = []; const _h = CALL.hangUp; CALL.hangUp = function () { hung.push(1); };
  const o = {};
  CALL.active = true; cr3RouteEvent('room-1', 'e1', 'tap_warm'); o.activeRoom = S.roomId; o.activeHung = hung.length;
  cr3RouteEvent('room-3', 'e2', 'tap_warm'); o.sameRoom = S.roomId; o.sameHung = hung.length;
  CALL.active = false; CALL._starting = true; cr3RouteEvent('room-1', 'e3', 'tap_warm'); o.startRoom = S.roomId; CALL._starting = false;
  CALL.hangUp = _h;
  cr3RouteEvent('room-1', 'e4', 'tap_warm'); await wait(40); o.freeRoom = S.roomId;
  return o;
});
R.rtLogs = await logs(/^rt_held$/);
await T('RT1 in a call, a tap for another room: still in the call\'s room, no hang-up, rt_held', () => ok(R.rt.activeRoom === 'room-3' && R.rt.activeHung === 0 && R.rtLogs.length >= 1, JSON.stringify(R.rt)));
await T('RT2 while a call is being started/accepted (_starting): held the same way', () => ok(R.rt.startRoom === 'room-3' && R.rtLogs.length >= 2, JSON.stringify(R.rt)));
await T('RT3 a tap for the call\'s own room, and a tap with no call: the original (no hang-up; enters the room)', () => ok(R.rt.sameRoom === 'room-3' && R.rt.sameHung === 0 && R.rt.freeRoom === 'room-1', JSON.stringify(R.rt)));

/* GK-1 */
R.gk = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const o = {};
  const r1 = roomById('room-1'), r2 = roomById('room-2');
  const now = new Date(2026, 10, 16, 12, 0, 0).getTime(), end = new Date(2026, 11, 16, 23, 59, 59).getTime();
  r1.grant = true; r1.grantExpires = end; r2.grant = true; r2.grantExpires = end; saveRooms();
  o.en = gkText(r1, now); o.one = gkText({ grantExpires: now + 43200000 }, now); o.ended = gkText({ grantExpires: now - 1 }, now);
  const lang = S.user.lang; S.user.lang = 'th'; o.th = gkText(r1, now); S.user.lang = lang;
  o.keys = LANG_ORDER.filter((l) => !(L10N[l] && L10N[l].gk_until && L10N[l].gk_until_1 && L10N[l].gk_ended && GK_L10N[l]));
  enterRoom('room-3'); await wait(40); openPanel();
  const c1 = document.querySelector('#left-panel .rc2[data-room="room-1"]'), c2 = document.querySelector('#left-panel .rc2[data-room="room-2"]'), c3 = document.querySelector('#left-panel .rc2[data-room="room-3"]');
  o.k1 = c1 ? c1.querySelectorAll('.rc2-key').length : -1; o.k3 = c3 ? c3.querySelectorAll('.rc2-key').length : -1;
  const n2 = c2 && c2.querySelector('.rc2-name'); o.order = n2 ? Array.from(n2.children).map((x) => x.className) : [];
  /* a name that fits by count but is wide in pixels: the icons stay whole and inside the name line; the name alone is clipped */
  const t2 = r2.title; r2.title = 'WWWWWWWWWWWWWW'; saveRooms(); renderPanel(); await wait(30);
  const w2 = document.querySelector('#left-panel .rc2[data-room="room-2"]'), wn = w2 && w2.querySelector('.rc2-name'), wk = w2 && w2.querySelector('.rc2-key svg'), wb = w2 && w2.querySelector('.rc2-mute'), wt = w2 && w2.querySelector('.rc2-nt');
  const R0 = (e) => e ? e.getBoundingClientRect() : { left: 0, right: 0, width: 0 };
  o.wide = { key: R0(wk).width > 8 && R0(wk).right <= R0(wn).right + 1, bell: R0(wb).width > 8 && R0(wb).right <= R0(wk).left + 1, clipped: wt ? wt.scrollWidth > wt.clientWidth : null };
  if (wt) wt.click(); await wait(30); o.wideToast = $('toast').textContent; o.wideStay = S.roomId;
  r2.title = t2; saveRooms(); renderPanel(); await wait(30);
  /* the tap reads the real clock: give room-1 a grant that is still running today (the fixed dates above went past on 2026-12-16) */
  r1.grantExpires = Date.now() + 31 * 86400000; saveRooms(); renderPanel(); await wait(30);
  document.querySelector('#left-panel .rc2[data-room="room-1"] .rc2-key').click(); await wait(30);
  o.toast = $('toast').textContent; o.toastOn = $('toast').classList.contains('show'); o.stayed = S.roomId; o.panel = S.panelOpen;
  closePanel(); delete r1.grant; delete r1.grantExpires; delete r2.grant; delete r2.grantExpires; saveRooms();
  return o;
});
await T('GK1 a granted room\'s card shows the key directly AFTER the name (after a muted room\'s bell); an ungranted room none', () => ok(R.gk.k1 === 1 && R.gk.k3 === 0 && /^rc2-n[tm]$/.test(R.gk.order[0]) && R.gk.order[1] === 'rc2-mute' && R.gk.order[2] === 'rc2-key', JSON.stringify(R.gk)));
await T('GK6 a wide name that fits by count: the bell and the key stay whole inside the line, the name alone is clipped, and a tap on it shows the whole name (the room does not open)', () => ok(R.gk.wide.key && R.gk.wide.bell && R.gk.wide.clipped === true && R.gk.wideToast === 'WWWWWWWWWWWWWW' && R.gk.wideStay === 'room-3', JSON.stringify([R.gk.wide, R.gk.wideToast, R.gk.wideStay])));
await T('GK2 the toast: end date and whole days left (rounded up), singular for 1, "ended" after the date', () => ok(R.gk.en === 'Initiator status · until Dec 16, 2026 · 31 days left' && R.gk.one === 'Initiator status · until Nov 17, 2026 · 1 day left' && /^Initiator status · ended Nov 16, 2026$/.test(R.gk.ended), JSON.stringify([R.gk.en, R.gk.one, R.gk.ended])));
await T('GK3 in Thai: the Thai words and the Buddhist year', () => ok(/^สถานะผู้ริเริ่ม · ถึง .*2569 · เหลือ 31 วัน$/.test(R.gk.th), R.gk.th));
await T('GK4 all three strings in every one of the 21 languages', () => ok(R.gk.keys.length === 0, R.gk.keys.join(',')));
await T('GK5 a tap on the key shows the toast and does NOT open that room (the rail stays, the room on screen stays)', () => ok(R.gk.toastOn && /^Initiator status · until /.test(R.gk.toast) && R.gk.stayed === 'room-3' && R.gk.panel === true, JSON.stringify(R.gk)));

/* PW (c3): every field, as the browser has it — after load, after the runtime-built ones appear, after a focus */
R.pw = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* c6, KC-1: the create sheet opens only with all three keys — give this phone its own set for the sheet, then take it back */
  const kc0 = ['tb_dg_key', 'tb_cf_tid', 'tb_cf_tok'].map((k) => localStorage.getItem(k)); ['tb_dg_key', 'tb_cf_tid', 'tb_cf_tok'].forEach((k) => localStorage.setItem(k, k + '-test'));
  try { openS3(); } catch (_) {} await wait(80);
  ['tb_dg_key', 'tb_cf_tid', 'tb_cf_tok'].forEach((k, i) => { if (kc0[i] == null) localStorage.removeItem(k); else localStorage.setItem(k, kc0[i]); });
  try { if (typeof p6AskName === 'function') p6AskName('room-3'); } catch (_) {} await wait(80);
  const s0 = $('s0-name'); if (s0) { s0.focus(); s0.blur(); }
  await wait(1500);
  const TEXT = /^(text|search|url|email|tel|number|date|)$/;
  const all = Array.from(document.querySelectorAll('input, textarea'));
  const o = { n: all.length, pw: [], np: [], notOff: [], noFlags: [], keys: {} };
  for (const el of all) {
    const t = (el.getAttribute('type') || '').toLowerCase(), id = el.id || el.className || el.tagName;
    if (t === 'password') o.pw.push(id);
    if (/password/.test(el.getAttribute('autocomplete') || '')) o.np.push(id);
    if (el.tagName === 'TEXTAREA' || TEXT.test(t)) {
      if (el.getAttribute('autocomplete') !== 'off') o.notOff.push(id + '=' + el.getAttribute('autocomplete'));
      if (!el.hasAttribute('data-1p-ignore') || el.getAttribute('data-lpignore') !== 'true' || !el.hasAttribute('data-bwignore') || el.getAttribute('data-form-type') !== 'other') o.noFlags.push(id);
    }
  }
  for (const k of ['k-dg', 'k-tid', 'k-tok', 'k-pat']) { const el = $(k); o.keys[k] = el ? { type: el.type, mask: getComputedStyle(el).webkitTextSecurity || getComputedStyle(el).getPropertyValue('-webkit-text-security') } : null; }
  o.seen = ['s0-name', 's10-name', 's4b-name', 's4b-title', 'chat-input', 's3-name', 's3-myname', 'k-dg'].filter((id) => !!$(id));
  try { $('m-s3').classList.remove('show'); } catch (_) {}
  return o;
});
await T('PW1 no field is a password field: none is type=password and none is marked new-password or current-password, across every input and textarea (' + R.pw.n + ')', () => ok(R.pw.pw.length === 0 && R.pw.np.length === 0, JSON.stringify(R.pw)));
await T('PW2 every text field (names included, the create sheet\'s and thread fields included) says autocomplete="off" and carries the managers\' ignore flags', () => ok(R.pw.notOff.length === 0 && R.pw.noFlags.length === 0 && R.pw.seen.length >= 7, JSON.stringify(R.pw)));
await T('PW3 the four key fields stay hidden on screen: text fields masked with dots', () => ok(Object.values(R.pw.keys).every((k) => k && k.type === 'text' && k.mask === 'disc'), JSON.stringify(R.pw.keys)));

/* IL-1 (c4): links name the door that forwards to this page */
const DOOR = (target) => '<script>location.replace(\'./' + target + '\' + location.search + location.hash);</script>';
const ilProbe = () => p.evaluate(async () => {
  const r3 = roomById('room-3'), r1 = roomById('room-1');
  await ilAsk('test');
  r1.grant = true; r1.grantExpires = Date.now() + 864e6;
  const o = { door: IL.door, inv: invUrl(r3), raw: _ilInv(r3), dev: linkDeviceUrl(r3), devRaw: _ilDev(r3), grant: invUrl(r1), carry: rhCarryUrl(r3), path: location.pathname, origin: location.origin };
  delete r1.grant; delete r1.grantExpires;
  return o;
});
R.il = {};
R.il.cand = await ilProbe();
await p.route('**/talkbridge-app/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: DOOR('bridge-turn30-ship.html') }));
R.il.acc = await ilProbe();
await p.unroute('**/talkbridge-app/index.html');
await p.route('**/talkbridge-app/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: DOOR('bridge-turn29-post-ship.html') }));
await p.route('**/talkbridge-app/next.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: DOOR('bridge-turn30-ship-jenny.html') }));
R.il.neither = await ilProbe();
await p.unroute('**/talkbridge-app/index.html'); await p.unroute('**/talkbridge-app/next.html');
await p.route('**/talkbridge-app/*.html', (r) => { const u = r.request().url(); if (/\/(index|next)\.html/.test(u)) return r.fulfill({ status: 200, contentType: 'text/html', body: '<script>location.replace("https://example.com/")</script>' }); return r.continue(); });
R.il.garbage = await ilProbe();
await p.unroute('**/talkbridge-app/*.html');
/* an invite card drawn before the answer is redrawn with the door link */
R.il.card = await p.evaluate(async () => {
  const r3 = roomById('room-3'), was = r3.joined; r3.joined = false; enterRoom('room-3'); await new Promise((r) => setTimeout(r, 40));
  IL.door = null; try { sessionStorage.removeItem('tb_il_door_' + ilOwn()); } catch (_) {} renderInviteCard();
  const before = ($('inv-link') || {}).textContent || ''; await ilAsk('test'); const after = ($('inv-link') || {}).textContent || '';
  r3.joined = was; document.querySelectorAll('.invite-card').forEach((x) => x.remove());
  return { before, after };
});
/* opening a door link lands on the stage page with the payload */
{
  const pg = await ctx.newPage(); const errs2 = []; pg.on('pageerror', (e) => errs2.push(String(e)));
  await pg.goto(R.il.cand.inv); await pg.waitForFunction(() => window.TS && TS.mode !== 'loading', null, { timeout: 20000 }); await pg.waitForTimeout(400);
  R.il.land = await pg.evaluate(() => ({ path: location.pathname, invite: (window.debugLog || []).some((l) => l.ev === 'p2_tab_boot' && l.d && l.d.invite === true), room: S.roomId }));
  R.il.landErr = errs2; await pg.close();
}
const hashOf = (u) => u.slice(u.indexOf('#'));
await T('IL1 on a candidate page (next.html forwards here): the invite, a grant invite and a link-a-device link name next.html, with today\'s payload', () => { const c = R.il.cand, door = c.origin + '/stuff/talkbridge-app/next.html#j='; ok(c.door === 'next.html' && c.inv.startsWith(door) && c.dev.startsWith(door) && c.grant.startsWith(door) && hashOf(c.inv) === hashOf(c.raw) && hashOf(c.dev) === hashOf(c.devRaw) && c.raw.startsWith(c.origin + c.path + '#j='), JSON.stringify(c).slice(0, 600)); });
await T('IL2 the iPhone carry keeps this page\'s own address (never the door)', () => ok(R.il.cand.carry.startsWith(R.il.cand.origin + R.il.cand.path + '#j='), R.il.cand.carry.slice(0, 160)));
await T('IL3 when index.html forwards here (accepted), links name index.html', () => ok(R.il.acc.door === 'index.html' && R.il.acc.inv.startsWith(R.il.acc.origin + '/stuff/talkbridge-app/index.html#j='), JSON.stringify(R.il.acc).slice(0, 300)));
await T('IL4 a page neither door forwards to (Jenny, a superseded page), and a door that can\'t be read, build today\'s links', () => ok(R.il.neither.door === null && R.il.neither.inv === R.il.neither.raw && R.il.garbage.door === null && R.il.garbage.inv === R.il.garbage.raw, JSON.stringify([R.il.neither.door, R.il.garbage.door])));
await T('IL5 an invite card drawn before the answer is redrawn with the door link', () => ok(/\/talkbridge-app\/bridge-turn30-ship\.html#j=/.test(R.il.card.before) && /\/talkbridge-app\/next\.html#j=/.test(R.il.card.after), JSON.stringify(R.il.card).slice(0, 300)));
await T('IL6 opening the door link lands on the stage page with the payload applied, no page error', () => ok(R.il.land.path === STAGE && R.il.land.invite && R.il.landErr.length === 0, JSON.stringify(R.il.land) + R.il.landErr.join('|')));

/* TP-1 and SG-1 (c5): a fake Deepgram in the page — the address, the results, the close are ours; the microphone, the audio
   context and the worklet are Chromium's own */
R.dg = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (navigator.serviceWorker && typeof navigator.serviceWorker.getRegistrations !== 'function') navigator.serviceWorker.getRegistrations = () => Promise.resolve([]);
  const FW = []; const RealWS = window.WebSocket;
  class FakeDG {
    constructor(url) { this.url = url; this.readyState = 0; this._l = {}; this.sent = 0; FW.push(this); }
    send() { this.sent++; }
    addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); }
    _fire(t, ev) { const h = this['on' + t]; if (typeof h === 'function') h.call(this, ev); (this._l[t] || []).forEach((f) => f.call(this, ev)); }
    open() { this.readyState = 1; this._fire('open', {}); }
    msg(o) { this._fire('message', { data: JSON.stringify(o) }); }
    close(code) { if (this.readyState === 3) return; this.readyState = 3; this._fire('close', { code: code || 1000 }); }
    refuse() { this.readyState = 3; this._fire('error', {}); this._fire('close', { code: 1006 }); }
  }
  window.WebSocket = function (url, proto) { return /deepgram/.test(url) ? new FakeDG(url) : new RealWS(url, proto); };
  const keys0 = CALL.keys; CALL.keys = function () { const k = keys0.apply(this, arguments) || {}; return Object.assign({}, k, { dg: 'test-key' }); };
  const sent = []; const send0 = sendChatText; sendChatText = function (t, a, o) { sent.push({ t: t, o: o }); return Promise.resolve(); };
  const fin = (t, sf) => ({ type: 'Results', is_final: true, speech_final: !!sf, channel: { alternatives: [{ transcript: t }] } });
  const mid = (t) => ({ type: 'Results', is_final: false, speech_final: false, channel: { alternatives: [{ transcript: t }] } });
  const ac = new AudioContext(); const osc = ac.createOscillator(); const dst = ac.createMediaStreamDestination(); osc.connect(dst); osc.start();
  const micOn = () => { CHATMIC.on = true; CHATMIC.stream = dst.stream.clone(); };
  const hidden = (v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
  const ev = (re) => (window.debugLog || []).filter((l) => re.test(l.ev)).map((l) => ({ ev: l.ev, d: l.d }));
  const o = {};
  enterRoom('room-1'); await wait(60);
  /* SG: the address, then one sentence from many pieces */
  micOn(); startDeepgram(); const a = FW[FW.length - 1]; a.open(); await wait(400);
  o.url = a.url; o.active = dgActive;
  a.msg(mid('what if')); a.msg(fin('what if i had to tell you')); a.msg(mid('about the')); a.msg(fin('about the time that i drove down the road')); a.msg(fin('the sky was blue'));
  await wait(120); o.beforeEnd = sent.length;
  a.msg(fin('and the house was red', true)); await wait(200);
  o.speech = sent.slice(); sent.length = 0;
  /* UtteranceEnd ends it too; an interim alone is never sent */
  a.msg(fin('first piece')); a.msg(fin('second piece')); a.msg({ type: 'UtteranceEnd', last_word_end: 2.1 }); await wait(200);
  o.uend = sent.slice(); sent.length = 0;
  a.msg(mid('only an interim')); await wait(150); a.msg({ type: 'UtteranceEnd' }); await wait(150);
  o.interim = sent.slice(); sent.length = 0;
  /* no words at all for SG_IDLE_MS: sent (shortened for the test) */
  const idle0 = SG_IDLE_MS; SG_IDLE_MS = 250; a.msg(fin('left hanging')); await wait(150); o.idleEarly = sent.length; await wait(300); SG_IDLE_MS = idle0;
  o.idle = sent.slice(); sent.length = 0;
  /* the cap */
  const cap0 = SG_MAX_CHARS; SG_MAX_CHARS = 30; a.msg(fin('one two three four')); a.msg(fin('five six seven eight')); await wait(200); SG_MAX_CHARS = cap0;
  o.cap = sent.slice(); sent.length = 0;
  /* turning the mic off with words gathered: they are sent (as chat), once */
  a.msg(fin('just before the tap')); CHATMIC.stop(); await wait(250);
  o.micOff = sent.slice(); o.micOffOn = CHATMIC.on; sent.length = 0;
  /* the last words still interim when the mic goes off: sent too */
  micOn(); startDeepgram(); const t1 = FW[FW.length - 1]; t1.open(); await wait(400);
  t1.msg(fin('the first part')); t1.msg(mid('and the words still being said')); CHATMIC.stop(); await wait(250);
  o.tail = sent.slice(); sent.length = 0;
  /* Deepgram closes with words gathered: sent */
  micOn(); startDeepgram(); const b = FW[FW.length - 1]; b.open(); await wait(400);
  b.msg(fin('cut off by the service')); b.close(1011); await wait(250);
  o.onClose = sent.slice(); sent.length = 0;
  /* the room changes with words gathered: dropped, never sent */
  await wait(2300); const c = FW[FW.length - 1]; if (c !== b && c.readyState === 0) c.open(); await wait(400);
  c.msg(fin('meant for room one')); const g0 = GEN.n; GEN.bump('test'); stopDeepgram(); await wait(250);
  o.changed = sent.slice(); o.dropped = ev(/^sg_dropped$/).slice(-1)[0] || null; sent.length = 0;
  CHATMIC.stop(); await wait(50);
  /* TP: a start while hidden opens nothing and waits; the return starts it at once */
  const n0 = FW.length; micOn(); hidden(true); startDeepgram(); await wait(50);
  o.hiddenOpened = FW.length - n0; o.waiting = ev(/^tp_waiting$/).length;
  hidden(false); await wait(80);
  o.resumedOpened = FW.length - n0; o.resumed = ev(/^tp_resumed$/).slice(-1)[0] || null;
  const d = FW[FW.length - 1]; d.open(); await wait(400);
  /* the key banner: a socket that opened never raises it; offline never; a never-opened socket on screen and online does */
  const banner = () => $('dg-fail-banner').classList.contains('show');
  dgShowFailBanner(); o.openedBanner = banner(); o.stopped = ev(/^tp_stopped$/).slice(-1)[0] || null;
  d.close(1000); dgHideFailBanner(); CHATMIC.stop(); await wait(2200);
  /* three refusals at the handshake, on screen and online: the KEY banner */
  micOn(); dgFailCount = 0; startDeepgram(); FW[FW.length - 1].refuse(); await wait(2150); FW[FW.length - 1].refuse(); await wait(2150); FW[FW.length - 1].refuse(); await wait(100);
  o.keyBanner = banner(); o.keyFails = dgFailCount;
  /* offline: three failures stop the retries with no banner; coming back online starts again */
  dgHideFailBanner(); dgFailCount = 0; Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
  startDeepgram(); FW[FW.length - 1].refuse(); await wait(2150); FW[FW.length - 1].refuse(); await wait(2150); const n1 = FW.length; FW[FW.length - 1].refuse(); await wait(2200);
  o.offBanner = banner(); o.offStopped = ev(/^tp_stopped$/).slice(-1)[0] || null; o.offRetried = FW.length - n1;
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true }); window.dispatchEvent(new Event('online')); await wait(80);
  o.onlineOpened = FW.length - n1; o.onlineResumed = (ev(/^tp_resumed$/).slice(-1)[0] || {}).d || null;
  FW[FW.length - 1].open(); await wait(300);
  CHATMIC.stop(); await wait(50);
  /* a call's start while hidden is not held (its partner reads the captions) */
  { const n2 = FW.length; const st0 = CALL.stream; CALL.stream = dst.stream.clone(); CALL.active = true; CALL.micOn = true; Object.defineProperty(document, 'hidden', { value: true, configurable: true }); startDeepgram(); await wait(50);
    o.callHidden = FW.length - n2; o.callHiddenLog = (window.debugLog || []).slice(-6).map((l) => l.ev + ' ' + JSON.stringify(l.d)); stopDeepgram(); CALL.active = false; CALL.stream = st0; Object.defineProperty(document, 'hidden', { value: false, configurable: true }); await wait(50); }
  /* the chat mic's track ended while away (iPhone): closed on return, nothing opened */
  { micOn(); startDeepgram(); const e1 = FW[FW.length - 1]; e1.open(); await wait(300); hidden(true); CHATMIC.stream.getAudioTracks().forEach((t) => t.stop()); const n3 = FW.length; hidden(false); await wait(80);
    o.ended = { on: CHATMIC.on, opened: FW.length - n3, log: (ev(/^tp_stopped$/).slice(-1)[0] || {}).d || null }; }
  /* a socket still open after 5 s away is replaced at once */
  { micOn(); startDeepgram(); const s1 = FW[FW.length - 1]; s1.open(); await wait(300); hidden(true); TP.hiddenAt = Date.now() - 6000; const n4 = FW.length; hidden(false); await wait(80);
    o.stale = { closed: s1.readyState === 3, opened: FW.length - n4, log: (ev(/^tp_resumed$/).slice(-1)[0] || {}).d || null };
    FW[FW.length - 1].open(); await wait(300); CHATMIC.stop(); await wait(50); }
  /* a dual room (Thai): both lanes end together, native first — a short English echo leaves the Thai line; a substantial English
     line displaces it (the arbitration, unchanged, sees whole sentences) */
  const r3 = roomById('room-3'), was = { myLang: r3.myLang, theirLang: r3.theirLang }; r3.myLang = 'th'; r3.theirLang = 'en'; saveRooms();
  enterRoom('room-3'); await wait(80);
  micOn(); startDeepgram(); const nat = FW[FW.length - 2], en = FW[FW.length - 1]; nat.open(); en.open(); await wait(400);
  o.dualUrls = [nat.url, en.url];
  nat.msg(fin('สวัสดี')); en.msg(fin('sawat')); nat.msg(fin('ครับ', true)); en.msg(fin('dee', false)); await wait(150); o.dualMid = sent.length;
  await wait(2200); o.dualThai = sent.slice(); sent.length = 0;
  nat.msg(fin('ไป')); en.msg(fin('i would like to go')); nat.msg(fin('ไหน', true)); en.msg(fin('to the market today', true)); await wait(2400);
  o.dualEnglish = sent.slice(); sent.length = 0;
  nat.msg(fin('ขอบคุณ')); en.msg(fin('cop')); en.msg(fin('khun')); nat.msg(fin('มาก', true)); en.msg(fin('mak', true)); await wait(2400);
  o.dualNoise = sent.slice(); sent.length = 0;
  nat.msg(fin('ลาก่อน')); CHATMIC.stop(); await wait(2400);
  o.dualOff = sent.slice(); sent.length = 0;
  r3.myLang = was.myLang; r3.theirLang = was.theirLang; saveRooms();
  window.WebSocket = RealWS; CALL.keys = keys0; sendChatText = send0; osc.stop(); ac.close();
  enterRoom('room-1'); await wait(50);
  o.sgSent = ev(/^sg_sent$/).map((x) => x.d.why);
  return o;
});
await T('SG1 Deepgram is asked for interim results, a sentence end after 1 s of silence and UtteranceEnd at 1.5 s', () => { const u = R.dg.url; ok(/interim_results=true/.test(u) && /endpointing=1000/.test(u) && /utterance_end_ms=1500/.test(u) && !/interim_results=false/.test(u) && !/endpointing=400/.test(u) && R.dg.active, u); });
await T('SG2 the pieces of one sentence go out as ONE message when the sentence ends — nothing before', () => ok(R.dg.beforeEnd === 0 && R.dg.speech.length === 1 && R.dg.speech[0].t === 'what if i had to tell you about the time that i drove down the road the sky was blue and the house was red' && R.dg.speech[0].o === 'voice', JSON.stringify(R.dg.speech)));
await T('SG3 Deepgram\'s UtteranceEnd ends the sentence too; an interim alone is never sent', () => ok(R.dg.uend.length === 1 && R.dg.uend[0].t === 'first piece second piece' && R.dg.interim.length === 0, JSON.stringify([R.dg.uend, R.dg.interim])));
await T('SG4 no words at all for the idle time: the gathered line is sent (not before)', () => ok(R.dg.idleEarly === 0 && R.dg.idle.length === 1 && R.dg.idle[0].t === 'left hanging', JSON.stringify(R.dg.idle)));
await T('SG5 a very long sentence is sent at the cap', () => ok(R.dg.cap.length === 1 && R.dg.cap[0].t === 'one two three four five six seven eight', JSON.stringify(R.dg.cap)));
await T('SG6 turning the chat mic off with words gathered sends them, once, and the mic is off', () => ok(R.dg.micOff.length === 1 && R.dg.micOff[0].t === 'just before the tap' && R.dg.micOffOn === false, JSON.stringify(R.dg.micOff)));
await T('SG7 Deepgram closing the socket with words gathered sends them', () => ok(R.dg.onClose.length === 1 && R.dg.onClose[0].t === 'cut off by the service', JSON.stringify(R.dg.onClose)));
await T('SG8 words gathered when the room changes are dropped, never sent (logged)', () => ok(R.dg.changed.length === 0 && R.dg.dropped && R.dg.dropped.d.why === 'room_changed', JSON.stringify([R.dg.changed, R.dg.dropped])));
await T('SG9 a dual (Thai) room: the lanes end together (the English lane\'s late piece joins its sentence); the Thai line is whole, written without a space', () => { const th = R.dg.dualThai.filter((x) => /[\u0E00-\u0E7F]/.test(x.t)), en = R.dg.dualThai.filter((x) => !/[\u0E00-\u0E7F]/.test(x.t)); ok(R.dg.dualUrls.every((u) => /utterance_end_ms=1500/.test(u)) && R.dg.dualMid === 0 && th.length === 1 && th[0].t === 'สวัสดีครับ' && en.length <= 1 && (!en.length || en[0].t === 'sawat dee'), JSON.stringify([R.dg.dualMid, R.dg.dualThai])); });
await T('SG10 a dual room: a substantial English sentence displaces the Thai one — one message, the whole English sentence', () => ok(R.dg.dualEnglish.length === 1 && /^i would like to go to the market today$/i.test(R.dg.dualEnglish[0].t), JSON.stringify(R.dg.dualEnglish)));
await T('SG11 a dual room: English-lane noise of short pieces does not displace the Thai sentence (the 10-character rule per piece)', () => ok(R.dg.dualNoise.some((x) => x.t === 'ขอบคุณมาก'), JSON.stringify(R.dg.dualNoise)));
await T('SG12 a dual room: the Thai sentence the arbitration is holding is sent when the mic goes off', () => ok(R.dg.dualOff.some((x) => x.t === 'ลาก่อน'), JSON.stringify(R.dg.dualOff)));
await T('SG13 the words still interim when the mic goes off are sent with the sentence', () => ok(R.dg.tail.length === 1 && R.dg.tail[0].t === 'the first part and the words still being said', JSON.stringify(R.dg.tail)));
await T('TP1 a start while the app is hidden opens nothing and waits (logged once)', () => ok(R.dg.hiddenOpened === 0 && R.dg.waiting >= 1, JSON.stringify([R.dg.hiddenOpened, R.dg.waiting])));
await T('TP2 back on screen, transcription starts at once', () => ok(R.dg.resumedOpened === 1 && R.dg.resumed && R.dg.resumed.d.why === 'visible' && R.dg.resumed.d.waited === true, JSON.stringify([R.dg.resumedOpened, R.dg.resumed])));
await T('TP3 a socket that opened never raises the key banner (stopped, logged)', () => ok(R.dg.openedBanner === false && R.dg.stopped && R.dg.stopped.d.why === 'no_audio', JSON.stringify([R.dg.openedBanner, R.dg.stopped])));
await T('TP4 three refusals at the handshake, on screen and online: the key banner (a real key problem still says so)', () => ok(R.dg.keyBanner === true && R.dg.keyFails >= 3, JSON.stringify([R.dg.keyBanner, R.dg.keyFails])));
await T('TP6 a call\'s start while hidden is not held (its partner reads the captions)', () => ok(R.dg.callHidden === 1, JSON.stringify([R.dg.callHidden, R.dg.callHiddenLog])));
await T('TP7 a chat mic whose track ended while away is closed on return, nothing opened', () => ok(R.dg.ended.on === false && R.dg.ended.opened === 0 && R.dg.ended.log && R.dg.ended.log.why === 'mic_ended', JSON.stringify(R.dg.ended)));
await T('TP8 a socket still open after 5 s away is replaced at once (its audio stopped while away)', () => ok(R.dg.stale.closed && R.dg.stale.opened === 1 && R.dg.stale.log && R.dg.stale.log.replaced === true, JSON.stringify(R.dg.stale)));
await T('TP5 offline: three failures stop the retries (G70\'s bound) with no key banner; back online, transcription starts again', () => ok(R.dg.offBanner === false && R.dg.offStopped && R.dg.offStopped.d.why === 'offline' && R.dg.offRetried === 0 && R.dg.onlineOpened === 1 && R.dg.onlineResumed && R.dg.onlineResumed.why === 'online', JSON.stringify([R.dg.offBanner, R.dg.offStopped, R.dg.offRetried, R.dg.onlineOpened, R.dg.onlineResumed])));

await T('X no uncaught page error in the whole run', () => ok(errs.length === 0, errs.join(' | ').slice(0, 600)));
await browser.close(); server.close();
console.log('\n30·ship browser: ' + pass + ' pass, ' + fail + ' fail');
process.exit(fail ? 1 : 0);

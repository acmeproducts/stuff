/* ═══════════ 30·ship PART · SG-1 sentence-group.js — ONE SENTENCE, ONE MESSAGE (§7.25 c5) ═══════════ */
/* @contract
   replaces: (none)   wraps: startDeepgram (after TP-1), stopDeepgram, CHATMIC.stop, onDGFinalCore, dgArbitrateEnglish (each original kept and called)
   adds: SG, sgLog, SG_IDLE_MS, SG_BOTH_MS, SG_TAIL_MS, SG_MAX_CHARS, SG_MAX_MS, sgJoin, sgLane, sgArm, sgDual, sgEnd, sgFlush, sgRelease, sgTake, _sgArbEn, _sgStart, _sgStop, _sgMicStop, _sgCore
   markers (sgLog's own prefix 'sg_'): sent, dropped, failed
   edits (assemble-30s IDENTITY, SG-url / SG-main / SG-en): the Deepgram addresses (the two transcription sockets and the key
   check's) ask for interim results, endpointing 1000 and utterance_end_ms 1500; the two result handlers take their line
   from sgTake.

   THE OWNER (2026-12-02): "it appears there's a timer instead of finding a pause … it chunks out what's being sent".
   THE CAUSE (log, android-flz 20:23): endpointing=400 with no interim results — every 0.4 s pause ended a final, and each
   final was sent as its own message and translated alone ("…the time that i drove down t…" / "was blue and the house on the
   right was" / "red").
   THE CHANGE (spec reviewed independently 2026-12-03): Deepgram ends a sentence after a second of silence (speech_final),
   backed by its UtteranceEnd (1.5 s with no words); the finals of a sentence are gathered per lane (native 'n', and the
   English lane 'en' of a dual room) and handed to the handler as ONE line — through the handler itself (a synthetic
   message), so every guard it has (the socket, the generation, the arbitration) still decides. Also ends: 3 s with no
   message at all, or the cap (600 characters / 25 s). Interim results only show the person is still talking; at an
   UtteranceEnd a newer interim gets SG_TAIL_MS for its final. A dual room ends when both lanes have ended (at most
   SG_BOTH_MS after the first), native first, then English, in one turn; the English lane's line displaces the native one
   only if one of its pieces would have on its own (the arbitration's 10-character rule is per piece, as it was tuned).
   NOTHING SAID IS LOST at a stop: a restart, a stop or Deepgram closing hands over the finals AND the unfinished interim
   tail; the native line held by the arbitration is released before the stop clears it; turning the chat mic off hands it
   all over while the mic still counts as on (onDGFinalCore lets that many lines through, within 10 s). A changed room
   (generation moved) drops it (sg_dropped), never sent elsewhere; a call's end drops it as before (teardown moves the
   generation; the caption would land after the call). */
var SG = { lanes: {}, idle: null, end: null, tail: null, late: [], enProbe: null, sent: 0, dropped: 0 };
var SG_IDLE_MS = 3000, SG_BOTH_MS = 700, SG_TAIL_MS = 400, SG_MAX_CHARS = 600, SG_MAX_MS = 25000;
function sgLog(what, d, lvl) { try { log('sg_' + what, d || {}, lvl || 'info'); } catch (_) {} }
/* a space between pieces, except between two Thai / CJK characters (those scripts write without spaces) */
function sgJoin(parts) {
  var out = '', tight = /[฀-๿぀-ヿ㐀-鿿豈-﫿가-힣]/;
  for (var i = 0; i < parts.length; i++) {
    var p = String(parts[i] || '').trim(); if (!p) continue;
    out += (out && !(tight.test(out.slice(-1)) && tight.test(p.charAt(0)))) ? ' ' + p : p;
  }
  return out;
}
function sgLane(lane, gen, sock) {
  var L = SG.lanes[lane];
  if (L && L.sock === sock) return L;
  if (L && (L.buf.length || L.mid)) { SG.dropped++; sgLog('dropped', { lane: lane, why: 'new_socket', n: L.buf.length }, 'warn'); }
  L = SG.lanes[lane] = { buf: [], mid: '', firstAt: 0, midAt: 0, ended: false, sock: sock, gen: gen };
  try {
    if (sock && sock.addEventListener) sock.addEventListener('close', function () { if (SG.lanes[lane] === L && (L.buf.length || L.mid)) sgFlush('close', true); });
  } catch (_) {}
  return L;
}
function sgArm() {
  if (SG.idle) clearTimeout(SG.idle);
  SG.idle = setTimeout(function () { SG.idle = null; sgFlush('idle', true); }, SG_IDLE_MS);
}
function sgDual() { var en = SG.lanes.en; return !!(en && en.sock && en.sock.readyState === 1 && GEN.is(en.gen)); }
/* the sentence ended on one lane; a dual room ends when both lanes have (a lane with nothing and no fresh interim counts as
   ended), or SG_BOTH_MS after the first */
function sgEnd(why, lane) {
  if (SG.idle) { clearTimeout(SG.idle); SG.idle = null; }
  if (!sgDual()) { sgFlush(why); return; }
  var L = SG.lanes[lane]; if (L) L.ended = true;
  var now = Date.now(), done = ['n', 'en'].every(function (k) { var x = SG.lanes[k]; return !x || x.ended || (!x.buf.length && (!x.mid || now - x.midAt > SG_TAIL_MS)); });
  if (done) { sgFlush(why); return; }
  if (!SG.end) SG.end = setTimeout(function () { SG.end = null; sgFlush(why); }, SG_BOTH_MS);
}
/* hand each lane's gathered line to its own handler, native first; withTail adds the unfinished interim (nothing more will come) */
function sgFlush(why, withTail) {
  if (SG.idle) { clearTimeout(SG.idle); SG.idle = null; }
  if (SG.end) { clearTimeout(SG.end); SG.end = null; }
  if (SG.tail) { clearTimeout(SG.tail); SG.tail = null; }
  ['n', 'en'].forEach(function (lane) {
    var L = SG.lanes[lane];
    if (!L) return;
    L.ended = false;
    if (withTail && L.mid) { L.buf.push(L.mid); L.mid = ''; }
    if (!L.buf.length) return;
    if (!GEN.is(L.gen)) { SG.dropped++; sgLog('dropped', { lane: lane, why: 'room_changed', n: L.buf.length }, 'warn'); L.buf = []; L.firstAt = 0; return; }
    SG.enProbe = lane === 'en' ? L.buf.reduce(function (a, b) { return String(b).length > a.length ? String(b) : a; }, '') : null;
    try { if (L.sock && typeof L.sock.onmessage === 'function') L.sock.onmessage({ data: JSON.stringify({ type: 'SgFlush', lane: lane, why: why }) }); }
    catch (e) { sgLog('failed', { lane: lane, e: String(e && e.message || e) }, 'error'); }
    finally { SG.enProbe = null; }
    if (L.buf.length) { SG.dropped++; sgLog('dropped', { lane: lane, why: 'refused', n: L.buf.length }, 'warn'); L.buf = []; L.firstAt = 0; }
  });
}
/* the native line the arbitration is holding (250 ms) goes out now — the stop that follows would clear it */
function sgRelease() {
  if (_dgPrimHoldTimer === null || !_dgPrimHeldText || !dgGen || !GEN.is(dgGen)) return false;
  var held = _dgPrimHeldText, g = dgGen, room = activeRoom();
  clearTimeout(_dgPrimHoldTimer); _dgPrimHoldTimer = null; _dgPrimHeldText = null;
  sgLog('sent', { lane: 'n', n: 1, why: 'released', chars: held.length }, 'ok');
  try { onDGFinal(held, g, room ? room.myLang : null); } catch (_) {}
  return true;
}
/* called by both result handlers in place of reading the alternative: returns the line to deliver, or null */
function sgTake(d, lane, gen, sock) {
  try {
    var L = sgLane(lane, gen, sock);
    if (d && d.type === 'SgFlush') {
      if (d.lane !== lane) return null;
      var line = sgJoin(L.buf), n = L.buf.length;
      L.buf = []; L.firstAt = 0;
      if (!line) return null;
      d.is_final = true; SG.sent++;
      sgLog('sent', { lane: lane, n: n, why: d.why || null, chars: line.length }, 'ok');
      return { transcript: line };
    }
    if (d && d.type === 'UtteranceEnd') {
      if (!L.buf.length) return null;
      if (L.mid) {   /* the last words are still interim: give their final a moment */
        if (!SG.tail) SG.tail = setTimeout(function () { SG.tail = null; sgEnd('utterance_end', lane); }, SG_TAIL_MS);
        return null;
      }
      sgEnd('utterance_end', lane); return null;
    }
    var alt = d && d.channel && d.channel.alternatives && d.channel.alternatives[0];
    if (!alt) return null;
    var t = String(alt.transcript || '').trim();
    if (!d.is_final) { if (t) { L.mid = t; L.midAt = Date.now(); L.ended = false; sgArm(); } return null; }
    L.mid = '';
    if (t) { if (!L.buf.length) L.firstAt = Date.now(); L.buf.push(t); }
    if (!L.buf.length) return null;
    if (d.speech_final) { sgEnd('speech_final', lane); return null; }
    if (SG.tail) { clearTimeout(SG.tail); SG.tail = null; sgEnd('utterance_end', lane); return null; }
    if (sgJoin(L.buf).length >= SG_MAX_CHARS || Date.now() - L.firstAt >= SG_MAX_MS) { sgEnd('cap', lane); return null; }
    sgArm();
    return null;
  } catch (e) {
    sgLog('failed', { lane: lane, e: String(e && e.message || e) }, 'error');
    return d && d.channel && d.channel.alternatives && d.channel.alternatives[0];   /* as before: this final alone */
  }
}
/* the English lane's line displaces the native one only if one of its pieces would have on its own */
var _sgArbEn = dgArbitrateEnglish;
dgArbitrateEnglish = function (text) { return _sgArbEn.call(this, SG.enProbe != null ? SG.enProbe : text); };
/* a new socket (a retry, a return to the app) first hands over what the old one gathered */
var _sgStart = startDeepgram;
startDeepgram = function () {
  try { sgFlush('restart', true); } catch (_) {}
  return _sgStart.apply(this, arguments);
};
var _sgStop = stopDeepgram;
stopDeepgram = function () {
  try { sgFlush('stop', true); sgRelease(); } catch (_) {}
  return _sgStop.apply(this, arguments);
};
/* the chat mic turned off: what was gathered is handed over while the mic still counts as on; the lines reach the chat
   path after the original stop has run, so onDGFinalCore lets that many lines through (within 10 s), once each */
var _sgMicStop = CHATMIC.stop;
CHATMIC.stop = function () {
  try {
    if (CHATMIC.on && !CALL.active) {
      var n = ['n', 'en'].filter(function (k) { var L = SG.lanes[k]; return L && (L.buf.length || L.mid) && GEN.is(L.gen); }).length;
      if (_dgPrimHoldTimer !== null && _dgPrimHeldText) n++;
      for (var i = 0; i < n; i++) SG.late.push({ at: Date.now() });
      if (n) sgFlush('mic_off', true);
    }
  } catch (_) {}
  return _sgMicStop.apply(this, arguments);
};
var _sgCore = onDGFinalCore;
onDGFinalCore = function (text) {
  var now = Date.now();
  SG.late = SG.late.filter(function (x) { return now - x.at < 10000; });
  if (!CHATMIC.on && !CALL.active && SG.late.length) {
    SG.late.shift();
    CHATMIC.on = true;
    try { return _sgCore.apply(this, arguments); } finally { CHATMIC.on = false; }
  }
  return _sgCore.apply(this, arguments);
};

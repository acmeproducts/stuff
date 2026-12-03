/* ═══════════ 30·ship PART · TP-1 transcribe-return.js — TRANSCRIPTION COMES BACK WITH THE APP; THE KEY BANNER ONLY FOR A KEY (§7.25 c5) ═══════════ */
/* @contract
   replaces: (none)   wraps: startDeepgram (SG-1 wraps it again, outside), dgShowFailBanner (each original kept and called)
   adds: TP, tpLog, tpWanted, tpBusy, tpResume, _tpStart, _tpBanner, tpInit
   markers (tpLog's own prefix 'tp_'): waiting, resumed, stopped

   THE OWNER (2026-12-02): "Transcription stopped — check your Deepgram key" while the key verifies, and the first sentence
   lost after coming back to the app. THE LOG (android-flz 20:20–20:22 UTC): dg_open (the key works) → blur → Deepgram closes
   1011 (~10 s with no audio: a hidden page stops feeding the mic) → the 2 s retry kept opening sockets while hidden, each
   one that never got audio counted, the third raised the KEY banner; back on screen nothing reopened for 25 s.
   THE CHANGE (spec reviewed independently 2026-12-03): (1) a CHAT-MIC start asked for while the page is hidden opens
   nothing — it waits (tp_waiting, once) and runs on return (a call keeps today's bounded retry: its partner reads the
   captions); (2) on return (visible) and when the browser comes back online, if transcription is wanted and no socket is
   live or connecting, the fail count is cleared, the banner hidden and transcription restarted at once (tp_resumed); a
   socket still open after 5 s or more away is replaced (its audio stopped while away; a held-back close would otherwise
   wait for the 30 s watchdog); a live socket's suspended or interrupted audio is resumed; a chat mic whose track ended
   while away (iPhone) is closed without opening anything (C5-G2, tp_stopped mic_ended); (3) the key banner shows only when the failing socket never opened while the page
   was on screen and online — Deepgram refuses a bad key at the handshake, so a refused key never opens. Any other third
   failure stops the retries exactly as before (G70's bound is kept) with no banner (tp_stopped) and restarts at the next
   return or online. */
var TP = { waiting: false, opened: (typeof WeakSet === 'function') ? new WeakSet() : null, hiddenAt: 0, resumes: 0, stops: 0 };
function tpLog(what, d, lvl) { try { log('tp_' + what, d || {}, lvl || 'info'); } catch (_) {} }
function tpWanted() { return !!(CALL.active ? CALL.micOn : CHATMIC.on); }
function tpBusy() { return !!(dgActive || (dgWs && dgWs.readyState < 2)); }
var _tpStart = startDeepgram;
startDeepgram = function () {
  if (typeof document !== 'undefined' && document.hidden && CHATMIC.on && !CALL.active) {
    if (!TP.waiting) tpLog('waiting', { call: !!CALL.active }, 'info');
    TP.waiting = true;
    return;
  }
  TP.waiting = false;
  var before = dgWs, r = _tpStart.apply(this, arguments);
  try {
    var sock = dgWs;
    if (sock && sock !== before && TP.opened && sock.addEventListener) sock.addEventListener('open', function () { TP.opened.add(sock); });
  } catch (_) {}
  return r;
};
var _tpBanner = dgShowFailBanner;
dgShowFailBanner = function () {
  var sock = dgWs, opened = !!(sock && TP.opened && TP.opened.has(sock));
  var hidden = typeof document !== 'undefined' && !!document.hidden, offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (!opened && !hidden && !offline) return _tpBanner.apply(this, arguments);
  TP.stops++;
  tpLog('stopped', { why: offline ? 'offline' : hidden ? 'away' : 'no_audio', fails: dgFailCount }, 'warn');
};
function tpResume(why) {
  try {
    if (typeof document !== 'undefined' && document.hidden) return false;
    var away = TP.hiddenAt ? Date.now() - TP.hiddenAt : 0;
    if (why === 'visible') TP.hiddenAt = 0;
    if (!tpWanted()) { TP.waiting = false; return false; }
    if (CHATMIC.on && !CALL.active) {
      var tracks = CHATMIC.stream ? CHATMIC.stream.getAudioTracks().filter(function (t) { return t.readyState === 'live'; }) : [];
      if (!tracks.length) { TP.waiting = false; tpLog('stopped', { why: 'mic_ended', awayMs: away }, 'warn'); CHATMIC.stop(); return false; }
    }
    if (tpBusy()) {
      if (why === 'visible' && away >= 5000 && dgWs && dgWs.readyState === 1) {
        tpLog('resumed', { why: why, awayMs: away, replaced: true }, 'ok');
        TP.resumes++; stopDeepgram(); dgFailCount = 0; dgHideFailBanner(); startDeepgram();
        return true;
      }
      if (dgAudioCtx && (dgAudioCtx.state === 'suspended' || dgAudioCtx.state === 'interrupted') && dgAudioCtx.resume) { try { dgAudioCtx.resume(); } catch (_) {} tpLog('resumed', { why: why, audio: true }, 'ok'); }
      return false;
    }
    dgFailCount = 0; dgHideFailBanner();
    TP.resumes++;
    tpLog('resumed', { why: why, awayMs: away || null, waited: TP.waiting }, 'ok');
    startDeepgram();
    return true;
  } catch (e) { tpLog('stopped', { why: 'resume_failed', e: String(e && e.message || e) }, 'error'); return false; }
}
function tpInit() {
  try {
    document.addEventListener('visibilitychange', function () { if (document.hidden) TP.hiddenAt = Date.now(); else tpResume('visible'); });
    window.addEventListener('online', function () { tpResume('online'); });
  } catch (_) {}
}
tpInit();

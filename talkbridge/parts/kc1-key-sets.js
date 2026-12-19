/* ═══════════ PART · KC-1 key-sets.js — THE KEYS TRAVEL AND APPLY AS ONE COMPLETE SET (§7.27; 30·pre-ship-h1 and 30·ship c6) ═══════════ */
/* @contract
   replaces: (none)   wraps: CALL.keys, writeGrantedCredentials, enterRoom, relaySend, openS3, encInv (each original kept; CALL.keys's is used if the part fails)
   adds: KC, kcLog, KC_L10N, kcTrim, kcOwn, kcGrant, kcLink, kcAny, kcFull, kcCreateSet, kcUseSet, kcBlock, _kcKeys, _kcWrite, _kcEnter, _kcSend, _kcOpenS3, _kcEnc, kcInit
   markers (kcLog's own prefix 'kc_'): set, grant_replaced, grant_kept, create_blocked, link_keys, failed

   THE OWNER (2026-12-19): "It should not let you create a room if you don't have all the requisite keys … make sure that it
   completely overwrites the other credentials when I send a new link I don't want there to be any contention" — live.
   THE LOG (2026-12-19 10:51 UTC, prod): an owner with a Deepgram key and no TURN keys created a room and sent a creator-rights
   link; the other phone inherited the same incomplete set; both `turn_unavailable {hasCreds:false}`; ICE failed; no video.
   THE CAUSES (read in code): creating needed only a Deepgram key; CALL.keys mixed keys field by field across the link, the
   device's own and a granted set; a creator-rights link wrote only the keys it carried, so stale granted keys survived; links
   carried the device's own keys only.
   THE CHANGE: (a) the three keys (Deepgram, TURN token ID, TURN API token) are one SET — CALL.keys returns a whole set, never a
   mix: the first COMPLETE set (in a room this device created: own → grant → link; otherwise link → own → grant), else the
   first non-empty one in the same order; (b) a creator-rights link (and the relay's grant-restore) REPLACES the whole granted
   set — a key it lacks is removed; the device's own keys are never touched by a link; (c) the create sheet opens only with a
   complete set (own, else an unexpired grant), otherwise the person is told why in their language (an owner: add the three
   keys, and the keys sheet opens; a grantee: ask for a new link); (d) every link that carries keys carries the complete set
   this device creates with (link-a-device / the iPhone carry of a room it joined: exactly the set it is using).
   REVIEW 2026-12-19 (independent, before going live) applied: the first COMPLETE set wins (a partial own set never hides a
   complete grant); a creator-rights link re-sent for a room this phone already has (boot enters the room without joinRoom)
   still replaces the granted set; the relay's grant-restore is sent with the complete set and applied only for the room the
   grant belongs to (or when none is held); the carry writes the in-use set exactly. */
var KC = { last: null, blocked: 0, applied: null };
function kcLog(what, d, lvl) { try { log('kc_' + what, d || {}, lvl || 'info'); } catch (_) {} }
var KC_L10N = {
  en: { kc_need_keys: 'To create a room, add your Deepgram key, TURN token ID and TURN API token.', kc_need_link: 'To create rooms, ask the person who invited you for a new link.' },
  th: { kc_need_keys: 'หากต้องการสร้างห้อง ให้เพิ่มคีย์ Deepgram, TURN token ID และ TURN API token', kc_need_link: 'หากต้องการสร้างห้อง ให้ขอลิงก์ใหม่จากผู้ที่เชิญคุณ' },
  es: { kc_need_keys: 'Para crear una sala, añade tu clave de Deepgram, el TURN token ID y el TURN API token.', kc_need_link: 'Para crear salas, pide un enlace nuevo a quien te invitó.' },
  ja: { kc_need_keys: 'ルームを作成するには、Deepgram キー、TURN トークン ID、TURN API トークンを追加してください。', kc_need_link: 'ルームを作成するには、招待した人に新しいリンクを依頼してください。' },
  ko: { kc_need_keys: '방을 만들려면 Deepgram 키, TURN 토큰 ID, TURN API 토큰을 추가하세요.', kc_need_link: '방을 만들려면 초대한 사람에게 새 링크를 요청하세요.' },
  zh: { kc_need_keys: '要创建房间，请添加你的 Deepgram 密钥、TURN 令牌 ID 和 TURN API 令牌。', kc_need_link: '要创建房间，请向邀请你的人索取新链接。' },
  ar: { kc_need_keys: 'لإنشاء غرفة، أضف مفتاح Deepgram ومعرّف رمز TURN ورمز TURN API.', kc_need_link: 'لإنشاء غرف، اطلب رابطًا جديدًا من الشخص الذي دعاك.' },
  hi: { kc_need_keys: 'रूम बनाने के लिए अपनी Deepgram कुंजी, TURN टोकन ID और TURN API टोकन जोड़ें।', kc_need_link: 'रूम बनाने के लिए, जिसने आपको आमंत्रित किया है उससे नया लिंक माँगें।' },
  ru: { kc_need_keys: 'Чтобы создать комнату, добавьте ключ Deepgram, TURN token ID и TURN API token.', kc_need_link: 'Чтобы создавать комнаты, попросите у пригласившего вас новую ссылку.' },
  fr: { kc_need_keys: 'Pour créer un salon, ajoutez votre clé Deepgram, le TURN token ID et le TURN API token.', kc_need_link: 'Pour créer des salons, demandez un nouveau lien à la personne qui vous a invité.' },
  de: { kc_need_keys: 'Um einen Raum zu erstellen, füge deinen Deepgram-Schlüssel, die TURN-Token-ID und das TURN-API-Token hinzu.', kc_need_link: 'Um Räume zu erstellen, bitte die Person, die dich eingeladen hat, um einen neuen Link.' },
  it: { kc_need_keys: 'Per creare una stanza, aggiungi la tua chiave Deepgram, il TURN token ID e il TURN API token.', kc_need_link: 'Per creare stanze, chiedi un nuovo link a chi ti ha invitato.' },
  pt: { kc_need_keys: 'Para criar uma sala, adicione sua chave do Deepgram, o TURN token ID e o TURN API token.', kc_need_link: 'Para criar salas, peça um novo link a quem convidou você.' },
  vi: { kc_need_keys: 'Để tạo phòng, hãy thêm khóa Deepgram, TURN token ID và TURN API token.', kc_need_link: 'Để tạo phòng, hãy xin người đã mời bạn một liên kết mới.' },
  id: { kc_need_keys: 'Untuk membuat ruang, tambahkan kunci Deepgram, TURN token ID, dan TURN API token Anda.', kc_need_link: 'Untuk membuat ruang, minta tautan baru dari orang yang mengundang Anda.' },
  ms: { kc_need_keys: 'Untuk mencipta bilik, tambah kunci Deepgram, TURN token ID dan TURN API token anda.', kc_need_link: 'Untuk mencipta bilik, minta pautan baharu daripada orang yang menjemput anda.' },
  fil: { kc_need_keys: 'Para gumawa ng room, idagdag ang iyong Deepgram key, TURN token ID at TURN API token.', kc_need_link: 'Para gumawa ng mga room, humingi ng bagong link sa nag-imbita sa iyo.' },
  nl: { kc_need_keys: 'Voeg je Deepgram-sleutel, TURN-token-ID en TURN-API-token toe om een kamer te maken.', kc_need_link: 'Vraag degene die je heeft uitgenodigd om een nieuwe link om kamers te maken.' },
  sv: { kc_need_keys: 'För att skapa ett rum, lägg till din Deepgram-nyckel, TURN-token-ID och TURN-API-token.', kc_need_link: 'För att skapa rum, be personen som bjöd in dig om en ny länk.' },
  pl: { kc_need_keys: 'Aby utworzyć pokój, dodaj klucz Deepgram, TURN token ID i TURN API token.', kc_need_link: 'Aby tworzyć pokoje, poproś osobę, która cię zaprosiła, o nowy link.' },
  tr: { kc_need_keys: 'Oda oluşturmak için Deepgram anahtarınızı, TURN token ID ve TURN API token ekleyin.', kc_need_link: 'Oda oluşturmak için sizi davet eden kişiden yeni bir bağlantı isteyin.' }
};
(function () { try { for (var lang in KC_L10N) { if (!KC_L10N.hasOwnProperty(lang) || !L10N[lang]) continue; for (var k in KC_L10N[lang]) if (KC_L10N[lang].hasOwnProperty(k)) L10N[lang][k] = KC_L10N[lang][k]; } } catch (e) { kcLog('failed', { where: 'l10n', e: String(e && e.message || e) }, 'error'); } })();
/* the same cleaning CALL.keys always did: trimmed; the two TURN values printable ASCII only */
function kcTrim(v, ascii) { v = String(v || '').trim(); return ascii ? v.replace(/[^\x20-\x7E]/g, '') : v; }
function kcOwn() { try { return { dg: kcTrim(localStorage.getItem('tb_dg_key')), tid: kcTrim(localStorage.getItem('tb_cf_tid'), 1), tok: kcTrim(localStorage.getItem('tb_cf_tok'), 1) }; } catch (_) { return { dg: '', tid: '', tok: '' }; } }
function kcGrant() { var rec = grantRecord(); if (!rec || grantExpired(rec)) return null; var g = grantedCreds(); return { dg: kcTrim(g.dg), tid: kcTrim(g.tid, 1), tok: kcTrim(g.tok, 1) }; }
function kcLink() { var j = S.joinerKeys; return j ? { dg: kcTrim(j.k), tid: kcTrim(j.tid, 1), tok: kcTrim(j.tok, 1) } : null; }
function kcAny(s) { return !!(s && (s.dg || s.tid || s.tok)); }
function kcFull(s) { return !!(s && s.dg && s.tid && s.tok); }
/* the set this device may create rooms with: its own, complete; else an unexpired grant, complete */
function kcCreateSet() { var o = kcOwn(); if (kcFull(o)) return o; var g = kcGrant(); return kcFull(g) ? g : null; }
/* the set a call uses: whole, never mixed */
function kcUseSet() {
  var room = (typeof activeRoom === 'function') ? activeRoom() : null;
  var order = (room && room.role === 'creator') ? [['own', kcOwn()], ['grant', kcGrant()], ['link', kcLink()]] : [['link', kcLink()], ['own', kcOwn()], ['grant', kcGrant()]];
  var pick = null, i;
  for (i = 0; i < order.length && !pick; i++) if (kcFull(order[i][1])) pick = order[i];
  for (i = 0; i < order.length && !pick; i++) if (kcAny(order[i][1])) pick = order[i];
  var s = pick ? pick[1] : { dg: '', tid: '', tok: '' };
  var tag = (pick ? pick[0] : 'none') + ':' + (kcFull(s) ? 'complete' : 'incomplete');
  if (tag !== KC.last) { KC.last = tag; kcLog('set', { from: pick ? pick[0] : null, complete: kcFull(s) }, kcFull(s) ? 'ok' : 'warn'); }
  return { dg: s.dg, tid: s.tid, tok: s.tok };
}
var _kcKeys = CALL.keys;
CALL.keys = function () {
  try { return kcUseSet(); }
  catch (e) { kcLog('failed', { where: 'keys', e: String(e && e.message || e) }, 'error'); return _kcKeys.apply(this, arguments); }
};
/* a creator-rights link replaces the whole granted set: what it lacks is removed first. A grant-restore from the relay is
   applied only for the room the held grant belongs to, or when none is held. */
var _kcWrite = writeGrantedCredentials;
writeGrantedCredentials = function (p, roomId) {
  try {
    if (p && p.type === 'grant-restore') {
      var rec = grantRecord();
      if (rec && rec.room !== roomId) { kcLog('grant_kept', { why: 'restore_other_room', room: String(roomId).slice(-6), held: String(rec.room).slice(-6) }, 'warn'); return false; }
    }
    if (p && p.g === 1) KC.applied = p;
    [GK.dg, GK.tid, GK.tok].forEach(function (k) { localStorage.removeItem(k); });
    kcLog('grant_replaced', { room: String(roomId || '').slice(-6), dg: !!(p && p.k), tid: !!(p && p.tid), tok: !!(p && p.tok) }, (p && p.k && p.tid && p.tok) ? 'ok' : 'warn');
  } catch (_) {}
  return _kcWrite.apply(this, arguments);
};
/* a creator-rights link opened again for a room this phone already has: boot enters the room without joinRoom */
var _kcEnter = enterRoom;
enterRoom = function (id) {
  try {
    var p = S.invitePayload, r = roomById(id);
    if (p && p.g === 1 && p.r === id && r && r.role !== 'creator' && KC.applied !== p) writeGrantedCredentials(p, p.r);
  } catch (e) { kcLog('failed', { where: 'enter', e: String(e && e.message || e) }, 'error'); }
  return _kcEnter.apply(this, arguments);
};
/* the relay's grant-restore carries the complete set this device creates with */
var _kcSend = relaySend;
relaySend = function (m) {
  try {
    if (m && m.type === 'grant-restore') { var s = kcCreateSet(); if (s) { m.k = s.dg; m.tid = s.tid; m.tok = s.tok; } }
  } catch (_) {}
  return _kcSend.apply(this, arguments);
};
function kcBlock(where) {
  var own = kcOwn(), g = kcGrant();
  KC.blocked++;
  kcLog('create_blocked', { where: where, own: { dg: !!own.dg, tid: !!own.tid, tok: !!own.tok }, grant: g ? { dg: !!g.dg, tid: !!g.tid, tok: !!g.tok } : null }, 'warn');
  if (!kcAny(own) && grantRecord()) { toast(l10n('kc_need_link'), 5000); return; }
  toast(l10n('kc_need_keys'), 5000);
  try { openS11(); } catch (_) {}
}
var _kcOpenS3 = openS3;
openS3 = function () {
  if (!kcCreateSet()) { kcBlock('sheet'); return; }
  return _kcOpenS3.apply(this, arguments);
};
/* every link that carries keys carries a complete set */
var _kcEnc = encInv;
encInv = function (p) {
  try {
    if (p && typeof p === 'object' && p.r && ('k' in p || 'tid' in p || 'tok' in p)) {
      var carry = p.ld === 1 && p.role !== 'creator';
      var s = carry ? kcUseSet() : kcCreateSet();
      if (s && (p.k !== s.dg || p.tid !== s.tid || p.tok !== s.tok)) {
        var q = {}; for (var key in p) if (p.hasOwnProperty(key)) q[key] = p[key];
        q.k = s.dg; q.tid = s.tid; q.tok = s.tok; p = q;
        kcLog('link_keys', { carry: carry, complete: kcFull(s) }, 'ok');
      }
    }
  } catch (e) { kcLog('failed', { where: 'link', e: String(e && e.message || e) }, 'error'); }
  return _kcEnc.apply(this, [p]);
};
/* the Create button itself, in case the sheet was already open when the keys changed */
function kcInit() {
  try {
    document.addEventListener('click', function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('#s3-ok') : null;
      if (!t || kcCreateSet()) return;
      ev.stopImmediatePropagation(); ev.preventDefault();
      try { $('m-s3').classList.remove('show'); } catch (_) {}
      kcBlock('create');
    }, true);
  } catch (e) { kcLog('failed', { where: 'init', e: String(e && e.message || e) }, 'error'); }
}
kcInit();

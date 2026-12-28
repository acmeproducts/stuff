/* guest links end to end through the Worker: owner-only creation, one-time key delivery, lock after confirm, retries, expiry, stop */
import worker, { Vault, Usage, Book } from '../worker.js';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 260)); } };

const OWNER = 'ghp_owner_secret', DG = 'deepgram_secret_key_0123456789abcdef0123';
const asks = []; let askReply = () => new Response(JSON.stringify({ choices: [{ message: { content: '<think>x</think>```json\n{"en":"Funny","why":"ใช้เมื่อขำ","alts":["That is funny",5],"related":[{"th":"ขำ","en":"Hilarious","why":""},{"th":""}]}\n```' } }] }));
const thai = []; let thaiReply = () => new Response(JSON.stringify({ translation: 'สวัสดี', warnings: [] }));
globalThis.fetch = async (url, opts = {}) => {            // stand-in for GitHub: only the repo-permission check is used
  url = String(url);
  if (/api\.venice\.ai/.test(url)) { asks.push({ h: opts.headers, b: JSON.parse(opts.body) }); return askReply(); }
  if (url === 'https://api.iapp.co.th/v3/store/text/mt/translate') { thai.push({ headers: opts.headers, body: JSON.parse(opts.body) }); return thaiReply(); }
  if (/api\.github\.com\/repos\/[^/]+\/[^/]+$/.test(url)) return new Response(JSON.stringify({ permissions: { push: !/nopush/.test(opts.headers.Authorization) } }), { status: /bad/.test(opts.headers.Authorization) ? 401 : 200 });
  return new Response('?', { status: 500 });
};
let clock = 1_800_000_000_000;
const mem = new Map();
const state = { storage: { get: async k => mem.get(k), put: async (k, v) => { mem.set(k, JSON.parse(JSON.stringify(v))); } } };
let vault = null;
const bmem = new Map(); let book = null;
const umem = new Map(); let usage = null;                  // the usage log has its own storage, separate from the vault's
const env = { ALLOWED_OWNER: 'acmeproducts', NOW: () => clock,
  USAGE: { idFromName: n => n, get: () => { if (!usage) usage = new Usage({ storage: { get: async k => umem.get(k), put: async (k, v) => { umem.set(k, JSON.parse(JSON.stringify(v))); }, delete: async k => { umem.delete(k); } } }, env); return { fetch: (u, o) => usage.fetch(new Request(u, o)) }; } },
  BOOK: { idFromName: n => n, get: () => { if (!book) book = new Book({ storage: { get: async k => { const v = bmem.get(k); return v === undefined ? v : JSON.parse(JSON.stringify(v)); }, put: async (k, v) => { bmem.set(k, JSON.parse(JSON.stringify(v))); }, delete: async k => { bmem.delete(k); }, list: async o => new Map([...bmem].filter(([k]) => k.startsWith(o.prefix))) } }, env); return { fetch: (u, o) => book.fetch(new Request(u, o)) }; } },
  VAULT: { idFromName: n => n, get: () => { if (!vault) vault = new Vault(state, env); return { fetch: (u, o) => vault.fetch(new Request(u, o)) }; } } };
const O = 'https://acmeproducts.github.io';
const call = (path, { method = 'GET', body, token, origin = O } = {}) => worker.fetch(new Request('https://runner.example' + path, { method, headers: { Origin: origin, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
const cfg = { owner: 'acmeproducts', repo: 'stuff', pat: OWNER };
const list = async () => (await (await call('/admin/invites?owner=acmeproducts&repo=stuff', { token: OWNER })).json()).invites;
const newLink = async (name = 'Sam') => (await (await call('/admin/invite', { method: 'POST', body: { cfg, name } })).json());

(async () => {
  let r = await call('/health'); let j = await r.json(); ok('health answers', j.ok && j.v === 'c2');
  r = await call('/admin/vault', { method: 'POST', body: { cfg: { ...cfg, pat: 'nopush_token' }, keys: { deepgram: DG } } }); ok('owner area: a token without push access is refused', r.status === 403);
  r = await call('/admin/vault', { method: 'POST', body: { cfg: { ...cfg, pat: 'bad_token' }, keys: { deepgram: DG } } }); ok('owner area: a token GitHub rejects is refused', r.status === 403);
  r = await call('/admin/vault', { method: 'POST', body: { cfg: { ...cfg, owner: 'someoneelse' }, keys: { deepgram: DG } } }); ok('owner area: another owner is refused', r.status === 403);
  r = await call('/admin/invite', { method: 'POST', body: { cfg, name: 'Sam' } }); j = await r.json(); ok('a link cannot be made before the key is stored', !j.ok && r.status === 400, j);
  r = await call('/admin/vault', { method: 'POST', body: { cfg, keys: { deepgram: 'short' } } }); ok('a missing or short key is refused', r.status === 400);
  r = await call('/admin/vault', { method: 'POST', body: { cfg, keys: { deepgram: DG } } }); j = await r.json(); ok('key stored', j.ok && j.has[0] === 'deepgram', j);
  r = await call('/admin/invite', { method: 'POST', body: { cfg, name: '  ' } }); ok('a name is required', r.status === 400);

  const a = await newLink('Sam'); const code = a.code; ok('link created with a long code', a.ok && /^[a-z0-9]{40}$/.test(code), a);
  let l = (await list())[0]; ok('owner list shows the guest as unopened', l.name === 'Sam' && l.state === 'unopened' && l.openedAt === 0, l);
  r = await call('/admin/invites?owner=acmeproducts&repo=stuff', { token: 'nopush_token' }); ok('the list is owner-only', r.status === 403);
  ok('the list never contains a key', !JSON.stringify(await list()).includes(DG));

  for (let n = 0; n < 5; n++) r = await call('/invite/' + code + '/info'); j = await r.json();
  ok('preview/info works and returns no key', j.ok && j.name === 'Sam' && !JSON.stringify(j).includes(DG), j);
  ok('looking at a link many times does not use it up', (await list())[0].state === 'unopened');

  r = await call('/invite/' + 'z'.repeat(40) + '/info'); ok('an unknown code is a clean 404', r.status === 404);
  r = await call('/redeem', { method: 'POST', body: { code: 'short' } }); ok('a malformed code is refused', r.status === 404);

  r = await call('/redeem', { method: 'POST', body: { code } }); j = await r.json(); const claim1 = j.claim;
  ok('first redeem hands over the key once', j.ok && j.keys.deepgram === DG && claim1.length >= 24 && j.name === 'Sam', j);
  ok('while unconfirmed the state is opening', (await list())[0].state === 'opening');

  r = await call('/redeem', { method: 'POST', body: { code } }); j = await r.json(); const claim2 = j.claim;
  ok('a retry before confirm is allowed and gets a fresh claim', j.ok && claim2 !== claim1, j);
  r = await call('/confirm', { method: 'POST', body: { code, claim: claim1 } }); ok('the older claim can no longer confirm', r.status === 409);
  r = await call('/confirm', { method: 'POST', body: { code, claim: 'garbage' } }); ok('a made-up claim cannot confirm', r.status === 409);
  r = await call('/confirm', { method: 'POST', body: { code, claim: claim2 } }); j = await r.json(); ok('the current claim confirms and locks the link', j.ok, j);

  l = (await list())[0]; ok('owner list shows opened with a time', l.state === 'opened' && l.openedAt === clock, l);
  r = await call('/redeem', { method: 'POST', body: { code } }); j = await r.json(); ok('after the lock the key is never served again', r.status === 410 && !j.ok && !JSON.stringify(j).includes(DG), j);
  r = await call('/invite/' + code + '/info'); ok('after the lock the info page says the link is used', r.status === 404);
  r = await call('/confirm', { method: 'POST', body: { code, claim: claim2 } }); ok('confirming twice does not matter', r.status === 410);

  const b = await newLink('Kim'); r = await call('/redeem', { method: 'POST', body: { code: b.code } }); const kimClaim = (await r.json()).claim;
  clock += 11 * 60 * 1000;
  ok('an unconfirmed redeem frees the link again after ten minutes', (await list()).find(x => x.name === 'Kim').state === 'unopened');
  r = await call('/redeem', { method: 'POST', body: { code: b.code } }); j = await r.json(); ok('and it can be redeemed again', j.ok && j.keys.deepgram === DG);
  r = await call('/confirm', { method: 'POST', body: { code: b.code, claim: kimClaim } }); ok('the stale claim from before cannot confirm', r.status === 409);

  const c = await newLink('Lee'); r = await call('/redeem', { method: 'POST', body: { code: c.code } }); const leeClaim = (await r.json()).claim;
  r = await call('/redeem', { method: 'POST', body: { code: c.code } }); const forwarded = (await r.json()).claim;
  r = await call('/confirm', { method: 'POST', body: { code: c.code, claim: leeClaim } }); j = await r.json();
  ok('if the link was opened somewhere else first, the first device is told', r.status === 409 && /somewhere else/.test(j.error), j);

  const d = await newLink('Old'); clock += 8 * 86400000;
  ok('a never-opened link expires after seven days', (await list()).find(x => x.name === 'Old').state === 'expired');
  r = await call('/invite/' + d.code + '/info'); ok('an expired link is dead on the info page', r.status === 404);
  r = await call('/redeem', { method: 'POST', body: { code: d.code } }); ok('an expired link cannot be redeemed', r.status === 410);

  const e = await newLink('Max'); r = await call('/admin/revoke', { method: 'POST', body: { cfg, code: e.code } }); j = await r.json(); ok('owner can stop a link', j.ok);
  r = await call('/redeem', { method: 'POST', body: { code: e.code } }); ok('a stopped link cannot be redeemed', r.status === 410);
  r = await call('/admin/revoke', { method: 'POST', body: { cfg: { ...cfg, pat: 'nopush_token' }, code: code } }); ok('a guest-side caller cannot stop links', r.status === 403);
  r = await call('/admin/invite', { method: 'POST', body: { cfg: { ...cfg, pat: 'nopush_token' }, name: 'Eve' } }); ok('only the owner can create links (a guest cannot make more)', r.status === 403);

  r = await call('/invite/' + code + '/info', { origin: 'https://evil.example' }); ok('another website cannot be allowed by CORS', r.headers.get('Access-Control-Allow-Origin') === O);
  r = await call('/redeem', { method: 'OPTIONS' }); ok('preflight answers', r.status === 204);

  /* ---- usage log: separate storage, no message text, owner-only reading ---- */
  const U = (events, dev = 'abc123') => call('/usage', { method: 'POST', body: { dev, events } });
  const readU = async (days = 30) => (await call('/admin/usage?owner=acmeproducts&repo=stuff&days=' + days, { token: OWNER })).json();
  r = await U([{ kind: 'message', who: 'owner', room: 'Market', pair: 'en>th', side: 'south', mode: 'typed', trOk: true, build: 'r17', text: 'SECRET WORDS', original: 'SECRET WORDS', tr: 'SECRET WORDS' }]);
  ok('a device can send usage events', r.status === 200);
  j = await readU(); const ev = j.events.find(x => x.kind === 'message');
  ok('the owner reads the event back with room, pair, side, typed/spoken', j.ok && ev && ev.room === 'Market' && ev.pair === 'en>th' && ev.side === 'south' && ev.mode === 'typed' && ev.trOk === true, j);
  ok('no message text is ever stored, even if a device sends it', !JSON.stringify(j).includes('SECRET WORDS') && !JSON.stringify([...umem.values()]).includes('SECRET WORDS'));
  r = await call('/admin/usage?owner=acmeproducts&repo=stuff', { token: 'nopush_token' }); ok('usage can only be read by the owner', r.status === 403);
  r = await call('/admin/usage?owner=acmeproducts&repo=stuff'); ok('usage cannot be read with no token', r.status === 403);
  r = await U([{ kind: 'drop table', who: 'x', pair: 'bad pair', side: 'up', mode: 'telepathy' }]); j = await readU();
  ok('unknown kinds are ignored and odd values are cleaned', !j.events.some(x => x.kind === 'drop table') && !j.events.some(x => x.pair === 'bad pair'), j.events);
  r = await U(Array.from({ length: 80 }, () => ({ kind: 'session', who: 'owner' }))); j = await readU();
  ok('a batch is limited to 50 events', j.events.filter(x => x.kind === 'session').length === 50);
  ok('usage storage is separate from the vault', ![...mem.keys()].some(k => /^d:|^t:|^days$/.test(k)) && [...umem.keys()].some(k => /^d:/.test(k)));
  ok('the vault never holds usage and usage never holds the key', !JSON.stringify([...umem.values()]).includes(DG));
  const g = await newLink('Pat'); r = await call('/redeem', { method: 'POST', body: { code: g.code } }); const patClaim = (await r.json()).claim;
  r = await call('/confirm', { method: 'POST', body: { code: g.code, claim: patClaim } });
  j = await readU(); ok('opening a link is the first row for that guest', j.events.some(x => x.kind === 'opened' && x.who === 'Pat'), j.events.filter(x => x.kind === 'opened'));
  r = await call('/confirm', { method: 'POST', body: { code: g.code, claim: patClaim } }); j = await readU();
  ok('a repeated confirm does not add a second opened row', j.events.filter(x => x.kind === 'opened' && x.who === 'Pat').length === 1);
  clock += 100 * 86400000; await U([{ kind: 'message', who: 'owner', room: 'Late', pair: 'en>es', side: 'north', mode: 'spoken', trOk: false, stt: 'deepgram' }]);
  j = await readU(90); ok('raw events older than 90 days are dropped', !j.events.some(x => x.room === 'Market') && j.events.some(x => x.room === 'Late'), j.events.map(x => x.room));
  ok('the old raw day is really deleted from storage', [...umem.keys()].filter(k => /^d:/.test(k)).length === 1, [...umem.keys()]);
  ok('daily totals are kept after the raw events go', j.totals.some(t => t.n.message >= 1 && t.pairs['en>th'] >= 1), j.totals);
  ok('failed translations and speech engines are recorded', j.events.find(x => x.room === 'Late').trOk === false && j.events.find(x => x.room === 'Late').stt === 'deepgram');
  const brokenUsage = env.USAGE; env.USAGE = { idFromName: n => n, get: () => ({ fetch: async () => { throw new Error('usage storage down'); } }) };
  const h = await newLink('Ren'); r = await call('/redeem', { method: 'POST', body: { code: h.code } }); const renClaim = (await r.json()).claim;
  r = await call('/confirm', { method: 'POST', body: { code: h.code, claim: renClaim } }); ok('if the usage log is down, a guest link still opens', r.status === 200);
  env.USAGE = brokenUsage;
  const T = (body, opt = {}) => call('/thai', { method: 'POST', body, token: 'iapp_key_123456', ...opt });
  r = await T({ text: 'hello', from: 'en', to: 'th' }); j = await r.json(); ok('Thai relay returns the translation', j.ok && j.text === 'สวัสดี', j);
  ok('Thai relay sends the key, languages and rules that do not guess who is speaking', thai[0].headers.apikey === 'iapp_key_123456' && thai[0].body.source_lang === 'en' && thai[0].body.target_lang === 'th' && thai[0].body.rules.some(x => x.includes('ผม')), thai[0]);
  r = await T({ text: 'hello', from: 'en', to: 'vi' }); ok('Thai relay refuses other languages', r.status === 400);
  r = await T({ text: 'x'.repeat(2001), from: 'en', to: 'th' }); ok('Thai relay refuses very long text', r.status === 400);
  r = await T({ text: 'hello', from: 'en', to: 'th' }, { origin: 'https://evil.example' }); ok('Thai relay refuses other sites', r.status === 403);
  r = await T({ text: 'hello', from: 'en', to: 'th' }, { token: '' }); ok('Thai relay needs a key', r.status === 401);
  ok('refused calls never reach the Thai service', thai.length === 1);
  thaiReply = () => new Response('{}', { status: 401 }); r = await T({ text: 'hello', from: 'en', to: 'th' }); ok('a rejected key is reported as such', r.status === 401);
  thaiReply = () => new Response('{}'); r = await T({ text: 'hello', from: 'en', to: 'th' }); ok('an empty answer is an error', r.status === 502);
  thaiReply = () => { throw new Error('down'); }; r = await T({ text: 'hello', from: 'en', to: 'th' }); ok('a dead Thai service is reported', r.status === 504);
  ok('the relay stores nothing', !JSON.stringify([...mem.values(), ...umem.values()]).includes('iapp_key'));
  /* ---- her phrases ---- */
  const P = async (path, body, token, origin) => { const r = await call(path, { method: 'POST', body, token, ...(origin ? { origin } : {}) }); return { s: r.status, ...(await r.json()) }; };
  let k = await P('/admin/book', { cfg: { ...cfg, pat: 'nopush_token' }, keys: {} }); ok('book: only the owner can connect', k.s === 403);
  k = await P('/admin/book', { cfg, keys: {} }); const me = k.token; ok('book: the owner gets a token', k.ok && me.length === 48 && !k.paired && !k.speech, k);
  k = await P('/admin/book-link', { cfg, name: 'Friend' }); ok('book: no link before the speech key is stored', !k.ok);
  k = await P('/admin/book', { cfg, keys: { deepgram: DG, ai: { url: 'https://api.venice.ai/api/v1/chat/completions', key: 'VENICE-KEY', model: 'm', effort: 'low' } } }); ok('book: a second owner phone gets the same token', k.token === me && k.ai && k.speech);
  k = await P('/admin/book', { cfg, keys: { ai: { url: 'https://evil.example/x', key: 'VENICE-KEY', model: 'm' } } }); ok('book: another model address is ignored', JSON.parse(JSON.stringify(bmem.get('meta'))).keys.ai.url.includes('venice'));
  const bl = (await P('/admin/book-link', { cfg, name: 'Friend' })).code, claimA = 'a'.repeat(30), claimB = 'b'.repeat(30);
  k = await P('/book/open', { code: bl, claim: claimA }, '', 'https://evil.example'); ok('book: other sites are refused', k.s === 403);
  k = await P('/book/open', { code: bl, claim: claimA }); const her = k.token; ok('book: her page opens the link and gets the speech key', k.ok && k.keys.deepgram === DG && k.name === 'Friend' && her !== me, k);
  k = await P('/book/open', { code: bl, claim: claimA }); ok('book: a retry on the same phone works', k.token === her);
  k = await P('/book/open', { code: bl, claim: claimB }); ok('book: a second phone cannot use the link', k.s === 410 && !k.token);
  k = await P('/book/sync', { since: 0 }, 'wrong'); ok('book: a wrong token sees nothing', k.s === 401 && !k.items);
  k = await P('/book/sync', { items: [{ id: 'm-1', type: 'card', at: clock, d: { th: 'ก', en: 'a', st: 'ok' } }] }, me); ok('book: the owner cannot approve Thai', k.items[0].d.st === 'wait', k.items);
  k = await P('/book/sync', { since: k.rev, items: [{ id: 'm-1', type: 'card', at: clock + 5, d: { th: 'ก', en: 'a', st: 'ok' } }] }, her); ok('book: she can', k.items.length === 1 && k.items[0].d.st === 'ok' && k.items[0].by === 'her');
  k = await P('/book/sync', { items: [{ id: 'm-1', type: 'card', at: clock + 9, d: { th: 'ก', en: 'a', st: 'ok', ens: ['b'] } }] }, me); ok('book: the owner may add wordings to approved Thai', k.items[0].d.st === 'ok' && k.items[0].d.ens[0] === 'b');
  k = await P('/book/sync', { items: [{ id: 'm-1', type: 'card', at: clock + 12, d: { th: 'ข', en: 'a', st: 'ok' } }] }, me); ok('book: changed Thai needs her again', k.items[0].d.st === 'wait');
  k = await P('/book/sync', { items: [{ id: 'm-1', type: 'card', at: clock, d: { th: 'old', en: 'a', st: 'ok' } }, { id: '../x', type: 'card', at: clock, d: {} }, { id: 'zz', type: 'card', at: clock, d: { th: 'x'.repeat(13000) } }] }, her); ok('book: older, badly named and oversized entries are ignored', k.items.length === 1 && k.items[0].d.th === 'ข');
  k = await P('/book/clip', { id: 'f-1', pcm: 'QUJD' }, me); ok('book: a clip is stored', k.ok); k = await P('/book/clip-get', { id: 'f-1' }, her); ok('book: and played back', k.pcm === 'QUJD');
  k = await P('/book/clip', { id: 'f-2', pcm: 'x'.repeat(700001) }, me); ok('book: an oversized clip is refused', k.s === 400); await P('/book/clip-del', { id: 'f-1' }, her); k = await P('/book/clip-get', { id: 'f-1' }, her); ok('book: a deleted clip is gone', k.s === 404);
  k = await P('/book/ask', { task: 'meaning', th: 'ตลก' }, her); ok('book: the model suggests a meaning, cleaned', k.ok && k.en === 'Funny' && k.alts.length === 1 && k.related.length === 1, k); ok('book: the model key never reaches a phone', !JSON.stringify(k).includes('VENICE-KEY') && asks[0].h.Authorization === 'Bearer VENICE-KEY');
  k = await P('/book/ask', { task: 'write a poem' }, her); ok('book: only the set tasks are allowed', k.s === 400 && asks.length === 1);
  ok('book: thinking is kept low', asks[0].b.reasoning_effort === 'low');
  { const good = askReply; let n = 0; askReply = () => n++ ? good() : new Response('{}', { status: 400 }); k = await P('/book/ask', { task: 'related', th: 'ตลก', en: 'Funny' }, her); ok('book: a model without that setting is asked again without it', k.ok && !('reasoning_effort' in asks[asks.length - 1].b), k); }
  askReply = () => new Response('{}', { status: 402 }); k = await P('/book/ask', { task: 'phrase', en: 'hello' }, me); ok('book: a model failure is reported', !k.ok && /402/.test(k.error));
  await P('/admin/book-stop', { cfg }); k = await P('/book/sync', { since: 0 }, her); ok('book: the owner can cut her page off', k.s === 401); k = await P('/book/sync', { since: 0 }, me); ok('book: the cards stay', k.items.length === 1);
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();

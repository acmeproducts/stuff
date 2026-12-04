// Pairing relay core: holds one encrypted blob per pairing id for a couple of minutes, hands it out once.
// The server never sees the code or the plain token: the phone encrypts, the watch decrypts.
export const TTL_MS = 120000, MAX_BYTES = 4096, FAIL_LIMIT = 10, FAIL_WINDOW_MS = 60000;
const ID_RE = /^[0-9a-f]{64}$/;

export class RelayCore {
  constructor(store, now = Date.now) { this.s = store; this.now = now; this.fails = []; }
  _cleanup() { const t = this.now(); for (const [k, v] of this.s.entries()) if (t - v.at > TTL_MS) this.s.delete(k); }
  offer(id, blob) {
    if (typeof id !== "string" || !ID_RE.test(id)) return { status: 400, body: { error: "bad id" } };
    if (typeof blob !== "string" || blob.length < 16 || blob.length > MAX_BYTES) return { status: 400, body: { error: "bad payload" } };
    this._cleanup(); if (this.s.size >= 200) return { status: 429, body: { error: "busy" } };
    this.s.set(id, { blob, at: this.now() }); return { status: 200, body: { ok: true, ttl: TTL_MS / 1000 } };
  }
  claim(id) {
    const t = this.now(); this.fails = this.fails.filter(x => t - x < FAIL_WINDOW_MS);
    if (this.fails.length >= FAIL_LIMIT) return { status: 429, body: { error: "too many tries" } };
    if (typeof id !== "string" || !ID_RE.test(id)) { this.fails.push(t); return { status: 400, body: { error: "bad id" } }; }
    this._cleanup(); const v = this.s.get(id);
    if (!v) { this.fails.push(t); return { status: 404, body: { error: "not found or expired" } }; }
    this.s.delete(id); return { status: 200, body: { blob: v.blob } };
  }
}

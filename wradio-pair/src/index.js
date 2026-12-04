import { RelayCore } from "./relay.js";

const ALLOW = "https://acmeproducts.github.io";
const cors = (origin) => ({
  "access-control-allow-origin": origin === ALLOW ? ALLOW : ALLOW,
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
  "cache-control": "no-store",
  "content-type": "application/json",
});

// One Durable Object holds all pairing offers so every request sees the same data.
export class Relay {
  constructor(state) { this.state = state; this.core = null; }
  async _core() {
    if (!this.core) { const saved = (await this.state.storage.get("offers")) || {}; this.core = new RelayCore(new Map(Object.entries(saved))); }
    return this.core;
  }
  async fetch(req) {
    const core = await this._core(), url = new URL(req.url); let r;
    if (url.pathname === "/offer" && req.method === "POST") { let j = {}; try { j = await req.json(); } catch (e) {} r = core.offer(j.id, j.blob); }
    else if (url.pathname === "/claim" && req.method === "GET") r = core.claim(url.searchParams.get("id"));
    else r = { status: 404, body: { error: "not found" } };
    await this.state.storage.put("offers", Object.fromEntries(core.s.entries()));
    return new Response(JSON.stringify(r.body), { status: r.status });
  }
}

export default {
  async fetch(req, env) {
    const h = cors(req.headers.get("origin")), url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (url.pathname === "/health") return new Response(JSON.stringify({ ok: true, v: "wp1" }), { headers: h });
    if (url.pathname !== "/offer" && url.pathname !== "/claim") return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: h });
    const stub = env.RELAY.get(env.RELAY.idFromName("global"));
    const res = await stub.fetch("https://relay" + url.pathname + url.search, { method: req.method, body: req.method === "POST" ? await req.text() : undefined });
    return new Response(await res.text(), { status: res.status, headers: h });
  },
};

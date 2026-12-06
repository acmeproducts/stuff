import { RelayCore, LogCore } from "./relay.js";

const ALLOW = "https://acmeproducts.github.io";
const cors = (origin) => ({
  "access-control-allow-origin": origin === ALLOW ? ALLOW : ALLOW,
  "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
  "access-control-allow-headers": "content-type",
  "cache-control": "no-store",
  "content-type": "application/json",
});

// One Durable Object holds all pairing offers so every request sees the same data.
export class Relay {
  constructor(state) { this.state = state; this.core = null; this.log = null; }
  async _log() { if (!this.log) this.log = new LogCore((await this.state.storage.get("log")) || []); return this.log; }
  async _core() {
    if (!this.core) { const saved = (await this.state.storage.get("offers")) || {}; this.core = new RelayCore(new Map(Object.entries(saved))); }
    return this.core;
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/log") {
      const log = await this._log();
      if (req.method === "GET") return new Response(log.text(), { status: 200 });
      if (req.method === "DELETE") { log.clear(); await this.state.storage.put("log", log.lines); return new Response("{}", { status: 200 }); }
      let j = {}; try { j = await req.json(); } catch (e) {} const x = log.add(j.lines); if (x.status === 200) await this.state.storage.put("log", log.lines);
      return new Response(JSON.stringify(x.body), { status: x.status });
    }
    const core = await this._core(); let r;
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
    if (url.pathname === "/health") return new Response(JSON.stringify({ ok: true, v: "wp2" }), { headers: h });
    if (url.pathname !== "/offer" && url.pathname !== "/claim" && url.pathname !== "/log") return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: h });
    const stub = env.RELAY.get(env.RELAY.idFromName("global"));
    const res = await stub.fetch("https://relay" + url.pathname + url.search, { method: req.method, body: req.method === "POST" ? await req.text() : undefined });
    const out = await res.text();
    if (url.pathname === "/log" && req.method === "GET") return new Response(out, { status: 200, headers: { ...h, "content-type": "text/plain; charset=utf-8" } });
    return new Response(out, { status: res.status, headers: h });
  },
};

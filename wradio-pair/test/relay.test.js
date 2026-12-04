import test from "node:test";
import assert from "node:assert/strict";
import { RelayCore, TTL_MS, FAIL_LIMIT } from "../src/relay.js";

const id = (n) => n.toString(16).padStart(64, "0"), blob = "x".repeat(64);
const mk = () => { let t = 1000; const c = new RelayCore(new Map(), () => t); return { c, adv: (ms) => (t += ms) }; };

test("offer then claim returns the blob once", () => {
  const { c } = mk(); assert.equal(c.offer(id(1), blob).status, 200);
  const r = c.claim(id(1)); assert.equal(r.status, 200); assert.equal(r.body.blob, blob);
  assert.equal(c.claim(id(1)).status, 404);
});
test("expires after the time limit", () => {
  const { c, adv } = mk(); c.offer(id(2), blob); adv(TTL_MS + 1); assert.equal(c.claim(id(2)).status, 404);
});
test("still there just before expiry", () => {
  const { c, adv } = mk(); c.offer(id(3), blob); adv(TTL_MS - 1000); assert.equal(c.claim(id(3)).status, 200);
});
test("rejects bad ids and payloads", () => {
  const { c } = mk(); assert.equal(c.offer("nope", blob).status, 400); assert.equal(c.offer(id(4), "short").status, 400);
  assert.equal(c.offer(id(4), "x".repeat(5000)).status, 400); assert.equal(c.offer(id(4), 5).status, 400);
});
test("rate-limits guessing, then recovers", () => {
  const { c, adv } = mk(); for (let i = 0; i < FAIL_LIMIT; i++) assert.equal(c.claim(id(100 + i)).status, 404);
  assert.equal(c.claim(id(999)).status, 429); c.offer(id(5), blob); assert.equal(c.claim(id(5)).status, 429);
  adv(61000); assert.equal(c.claim(id(5)).status, 200);
});
test("a good claim does not count as a failure", () => {
  const { c } = mk(); for (let i = 0; i < 30; i++) { c.offer(id(200 + i), blob); assert.equal(c.claim(id(200 + i)).status, 200); }
});
test("caps how many offers are held", () => {
  const { c } = mk(); for (let i = 0; i < 200; i++) assert.equal(c.offer(id(300 + i), blob).status, 200);
  assert.equal(c.offer(id(900), blob).status, 429);
});

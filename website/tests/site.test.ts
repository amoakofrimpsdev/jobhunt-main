// What the page claims, checked against the app it claims it about; and the parts that guard people's messages.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { newSession, passwordOk, sessionOk } from "../src/lib/auth";
import { OPEN, STEPS, TEN } from "../src/lib/funnel";
import { allowed, sameOrigin, visitorOf } from "../src/lib/http";
import { QUESTIONS } from "../src/lib/questions";
import { locate, read, SAMPLES } from "../src/lib/reading";
import { newest, REPO } from "../src/lib/releases";
import { count, refererHost, report } from "../src/lib/stats";
import { createThread, deleteThread, getThread, listThreads, reply, setStatus, waiting } from "../src/lib/threads";

const visit = (h: Record<string, string> = {}) => new Request("http://site.test/api/event", { method: "POST", headers: { host: "site.test", origin: "http://site.test", "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X)", "x-real-ip": "203.0.113.9", ...h } });

test("the examples get the verdict the page promises, with the sentence found in the text", () => {
  for (const s of SAMPLES) {
    const r = read(s.text);
    assert.equal(r.verdict, s.verdict, s.name);
    if (r.quote) assert.ok(locate(s.text, r.quote), `${s.name}: "${r.quote}" is not in the text`);
  }
});

test("the form demo fills and leaves exactly what the extension does", () => {
  const box: { JobhuntEngine?: { keyFor(label: string, el: null): string } } & Record<string, unknown> = {};
  box.globalThis = box;
  vm.runInNewContext(readFileSync(new URL("../../extension/engine.js", import.meta.url), "utf8"), box);
  for (const q of QUESTIONS) {
    const key = box.JobhuntEngine!.keyFor(q.ask, null);
    if (q.key) assert.equal(key, q.key); else assert.ok(key.startsWith("q:"), `${q.ask} → ${key}`);
    assert.equal(Boolean(q.fill), Boolean(q.key));
  }
});

test("the funnel only narrows, and both lists have ten", () => {
  STEPS.reduce((before, s) => { assert.ok(s.count < before); return s.count; }, OPEN);
  assert.deepEqual([TEN.visa.length, TEN.any.length], [10, 10]);
  assert.equal(1319 - 1127, 64 + 52 + 43 + 33);
});

test("a session works until it expires, is changed, or the password changes", () => {
  process.env.ADMIN_PASSWORD = "short";
  assert.equal(passwordOk("short"), false, "a short password never opens the admin page");
  process.env.ADMIN_PASSWORD = "a-test-password-1";
  assert.equal(passwordOk("a-test-password-1"), true);
  assert.equal(passwordOk("a-test-password-2"), false);
  const s = newSession(), [exp, sig] = s.split(".");
  assert.equal(sessionOk(s), true);
  assert.equal(sessionOk(s, Date.now() + 8 * 864e5), false);
  assert.equal(sessionOk(`${Number(exp) + 1}.${sig}`), false);
  for (const bad of [undefined, "", ".", "abc", `${exp}.`]) assert.equal(sessionOk(bad), false);
  process.env.ADMIN_PASSWORD = "a-test-password-3";
  assert.equal(sessionOk(s), false);
});

test("changes are taken only from the site's own pages", () => {
  assert.equal(sameOrigin(visit()), true);
  assert.equal(sameOrigin(visit({ origin: "https://evil.test" })), false);
  assert.equal(sameOrigin(new Request("http://site.test", { headers: { host: "site.test" } })), false);
});

test("visits are counted without keeping an address, and people who opt out are not counted", async () => {
  await count(visit(), "view", { path: "/", ref: "https://www.reddit.com/r/f1visa" });
  await count(visit(), "view", { path: "/privacy" });
  await count(visit({ "x-real-ip": "203.0.113.10" }), "download:mac");
  await count(visit({ dnt: "1" }), "view", { path: "/" });
  await count(visit({ "sec-gpc": "1" }), "download:mac");
  await count(visit({ "user-agent": "Googlebot/2.1" }), "view", { path: "/" });
  await count(visit(), "view", { path: "/made-up" });
  const r = await report(7);
  assert.deepEqual([r.visitors, r.totals.view, r.downloads], [2, 2, 1]);
  assert.deepEqual(r.groups.from, [["reddit.com", 1]]);
  assert.ok(!visitorOf(visit()).includes("203.0.113"));
  assert.equal(refererHost("https://site.test/x", "site.test:3000"), "");
  assert.equal(refererHost("javascript:alert(1)", "site.test"), "");
});

test("a limit stops the sixth message, whatever the browser calls itself", async () => {
  const tries = [];
  for (let i = 0; i < 6; i++) tries.push(await allowed(visit({ "user-agent": `agent ${i}` }), "test", 5, 3600));
  assert.deepEqual(tries, [true, true, true, true, true, false]);
});

test("a conversation goes back and forth, reopens, and can be deleted for good", async () => {
  const id = await createThread({ kind: "bug", text: "It misread <b>this</b>", name: "", email: "" });
  assert.match(id, /^[\w-]{22}$/);
  assert.equal(waiting((await getThread(id))!.thread), true);
  assert.equal(await reply(id, "admin", "Fixed."), "ok");
  assert.equal(waiting((await getThread(id))!.thread), false);
  await setStatus(id, "closed");
  await reply(id, "user", "Still there");
  const t = (await getThread(id))!;
  assert.deepEqual([t.thread.status, t.messages.map((m) => m.from).join()], ["open", "user,admin,user"]);
  assert.ok(t.thread.firstReply > 0);
  await deleteThread(id);
  assert.equal(await getThread(id), null);
  assert.equal(await reply(id, "user", "hello?"), "missing");
  assert.equal(await setStatus(id, "open"), false);
  assert.equal((await listThreads()).length, 0);
  assert.equal(await getThread("../../x"), null);
});

test("each platform gets its newest file, and only from this project's releases", () => {
  const asset = (name: string, url = `${REPO}/releases/download/x/${name}`) => ({ name, size: 1, download_count: 0, browser_download_url: url });
  const r = newest([
    { tag_name: "v0.3.11", draft: false, prerelease: false, published_at: "2026-11-10", assets: [asset("Jobhunt_0.3.11_arm64.dmg"), asset("Jobhunt-windows-x64_0.3.11.zip"), asset("Jobhunt-extension_0.3.3.zip")] },
    { tag_name: "v0.4.0", draft: false, prerelease: false, published_at: "2026-12-30", assets: [asset("Jobhunt_0.4.0_arm64.dmg"), asset("Jobhunt-extension_0.4.0.zip", "https://evil.test/x.zip")] },
  ]);
  assert.deepEqual([r.mac?.version, r.windows?.version, r.extension?.version], ["0.4.0", "0.3.11", "0.3.3"]);
});

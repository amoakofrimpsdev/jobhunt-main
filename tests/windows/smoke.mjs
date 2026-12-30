// The built Windows app, run for real: .github/workflows/windows.yml unzips it on a Windows computer and runs
//   node tests/windows/smoke.mjs path/to/Jobhunt/Jobhunt.exe
// Everything happens in a throwaway data folder. (A Mac program made from the same launcher works too.)
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";

const exe = resolve(process.argv[2]);
const windows = process.platform === "win32";
const local = mkdtempSync(join(tmpdir(), "jobhunt smoke é "));
const data = join(local, "Jobhunt");
const PORTS = [47710, 47711, 47712, 47713];
const env = { ...process.env, LOCALAPPDATA: local, APPDATA: join(local, "Roaming"), JOBHUNT_PORTS: PORTS.join(","), JOBHUNT_QUIET: "1" };
const running = new Set();

function open(args = []) {
  const p = spawn(exe, args, { env, stdio: ["pipe", "pipe", "pipe"] });
  const run = { p, out: "", code: null };
  p.stdout.on("data", (c) => (run.out += c));
  p.stderr.on("data", (c) => (run.out += c));
  p.on("exit", (code) => { run.code = code ?? -1; running.delete(p); });
  running.add(p);
  return run;
}
async function until(what, check, seconds = 60) {
  for (let i = 0; i < seconds * 5; i++) { const v = await check(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error(`Timed out: ${what}`);
}
const answers = async () => (await Promise.all(PORTS.map((p) => fetch(`http://127.0.0.1:${p}/api/ext/ping`).then((r) => r.json()).then((j) => (j.app === "jobhunt" ? p : null), () => null)))).filter(Boolean);
const log = () => (existsSync(join(data, "jobhunt.log")) ? readFileSync(join(data, "jobhunt.log"), "utf8") : "");
const step = (name) => console.log(`ok  ${name}`);

let failed = false;
try {
  const pair = [open(), open()];
  await until("one of two opened together is up", () => pair.some((r) => r.out.includes("Jobhunt is open in your browser")));
  const second = await until("the other one steps aside", () => pair.find((r) => r.code !== null));
  assert.equal(second.code, 0);
  assert.match(second.out, /already (starting|open)/);
  assert.equal((await answers()).length, 1);
  assert.doesNotMatch(log(), /database is locked/);
  step("opened twice at once: one Jobhunt, no locked database");

  const first = pair.find((r) => r !== second);
  const third = open();
  await until("a later one points at the first", () => third.code !== null);
  assert.match(third.out, /already open at http/);
  step("opened again later: shows the one that is running");

  const [port] = await answers();
  const base = `http://127.0.0.1:${port}`;
  for (const page of ["/", "/jobs", "/profile", "/tracker", "/settings"]) assert.equal((await fetch(base + page)).status, 200, page);
  step("the pages load");

  const change = (path, method, body) => fetch(base + path, { method, headers: { "content-type": "application/json", origin: base }, body: JSON.stringify(body) });
  if (windows) {
    const r = await change("/api/ai", "PUT", { anthropicKey: "smoke-test-not-a-key" });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal((await r.json()).keys.anthropic, true);
    const kept = readFileSync(join(data, "keys.json"), "utf8");
    assert.match(kept, /dpapi:/);
    assert.doesNotMatch(kept, /smoke-test/);
    step("a key is encrypted by Windows and read back");
  }

  if (windows) {
    const packaged = join(local, "Packages", "Claude_test", "LocalCache", "Roaming", "Claude");
    mkdirSync(packaged, { recursive: true });
    writeFileSync(join(packaged, "claude_desktop_config.json"), "");
    assert.equal((await change("/api/claude", "POST", { install: true })).status, 200);
    const entry = JSON.parse(readFileSync(join(packaged, "claude_desktop_config.json"), "utf8")).mcpServers.jobhunt;
    assert.equal(resolve(entry.command).toLowerCase(), exe.toLowerCase());
    step("the Claude Desktop connector is written where a packaged Claude reads it");
  }
  const connector = open([join(dirname(exe), "app", "mcp", "jobhunt-mcp.cjs"), data]);
  connector.p.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_profile", arguments: {} } })}\n`);
  await until("the connector answers", () => connector.out.includes("\n"), 20);
  const reply = JSON.parse(connector.out.trim());
  assert.match(reply.result.content[0].text, /Target titles/);
  connector.p.stdin.end();
  step("the connector runs from the same program and reaches the app");

  first.p.kill();
  await until("it is gone", async () => first.code !== null && !(await answers()).length, 20);
  const again = open();
  await until("it opens again after being closed", () => again.out.includes("Jobhunt is open in your browser"));
  assert.doesNotMatch(log(), /Stopped by an error/);
  step("closed without warning, it opens again");
} catch (e) {
  failed = true;
  console.error(e, "\n--- jobhunt.log\n", log().slice(-4000));
} finally {
  for (const p of running) p.kill();
}
process.exit(failed ? 1 : 0);

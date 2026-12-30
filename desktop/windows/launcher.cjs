// Jobhunt.exe on Windows: Node's own runtime with this file built in (a Node single executable application). It
// starts the app's server from the "app" folder beside it, opens Jobhunt in the default browser, and keeps a small
// console window: closing that window quits Jobhunt. Data and jobhunt.log live in %LOCALAPPDATA%\Jobhunt.
//
// Given the path of a .cjs file (Claude Desktop does this for the Jobhunt connector), it runs that file instead,
// as plain Node would.
const { createRequire } = require("node:module");
const { execFile } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const appDir = path.join(path.dirname(process.execPath), "app");
const say = process.stdout.write.bind(process.stdout);

// The Chrome extension looks for the app on these ports, in this order. (JOBHUNT_PORTS is for testing.)
const PORTS = process.env.JOBHUNT_PORTS ? process.env.JOBHUNT_PORTS.split(",").map(Number) : [47600, 47601, 47602, 47603];

function ping(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/api/ext/ping", timeout: 1500 }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => { try { resolve(JSON.parse(body).app === "jobhunt"); } catch { resolve(false); } });
    });
    req.on("timeout", () => { req.destroy(); resolve(false); });
    req.on("error", () => resolve(false));
  });
}

function free(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.listen(port, "127.0.0.1", () => s.close(() => resolve(true)));
  });
}

function openBrowser(url) {
  // rundll32 hands the address to the default browser without going through cmd.
  execFile("rundll32.exe", ["url.dll,FileProtocolHandler", url], () => undefined);
}

/**
 * One Jobhunt per data folder: two on one database fail with "database is locked". The first holds a named pipe,
 * which Windows frees when it ends however it ends, and answers there with its address once it is up.
 * Resolves to null for the first, or to what the running one answers ("" while it is still starting).
 */
function claim(data, address, tries = 4) {
  const name = `jobhunt-${createHash("sha256").update(data.toLowerCase()).digest("hex").slice(0, 16)}`;
  const pipe = process.platform === "win32" ? `\\\\.\\pipe\\${name}` : path.join(os.tmpdir(), `${name}.sock`);
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => { socket.on("error", () => undefined); socket.end(address()); });
    server.once("error", () => {
      let answer = "", gone = false;
      const socket = net.connect(pipe);
      socket.setTimeout(5000, () => socket.destroy());
      socket.on("data", (c) => (answer += c));
      socket.on("error", () => { gone = true; });
      socket.on("close", () => {
        if (!gone) return resolve(answer);
        // The one that held it ended in the meantime: try to be the first again.
        if (!tries) return reject(new Error("another Jobhunt is open but does not answer. Close its window, or restart the computer, then try again."));
        if (process.platform !== "win32") fs.rmSync(pipe, { force: true });
        setTimeout(() => claim(data, address, tries - 1).then(resolve, reject), 300);
      });
    });
    server.listen(pipe, () => resolve(null));
  });
}

/** Versions before 0.4.0 hold no pipe; they are found through the run.json they leave in the data folder. */
async function olderVersionRunning(data) {
  try {
    const run = JSON.parse(fs.readFileSync(path.join(data, "run.json"), "utf8"));
    process.kill(run.pid, 0); // throws when no such program of this person's is running
    return await ping(run.port);
  } catch {
    return false;
  }
}

/** Sends what the server prints to a file. In the window, one click selects text and Windows then holds every
 *  print, and the whole app with it, until a key is pressed. */
function logTo(file) {
  try { if (fs.statSync(file).size > 1_000_000) fs.rmSync(file); } catch { /* none yet */ }
  const write = (chunk, encoding, done) => {
    try { fs.appendFileSync(file, chunk); } catch { /* a full disk must not stop the app */ }
    const cb = typeof encoding === "function" ? encoding : done;
    if (cb) process.nextTick(cb);
    return true;
  };
  process.stdout.write = write;
  process.stderr.write = write;
  process.on("uncaughtExceptionMonitor", (e) => write(`Stopped by an error: ${e && e.stack ? e.stack : e}\n`));
}

async function main() {
  process.title = "Jobhunt";
  if (!fs.existsSync(path.join(appDir, "server.js"))) {
    throw new Error("its \"app\" folder is missing. If you opened Jobhunt from inside the zip, right-click the zip, choose Extract All, and open Jobhunt.exe from the new folder.");
  }
  const data = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Jobhunt");
  fs.mkdirSync(data, { recursive: true });

  let url = "";
  const running = await claim(data, () => url);
  if (running !== null) {
    say(running ? `Jobhunt is already open at ${running}. Showing it.\n` : "Jobhunt is already starting. It opens in your browser in a moment.\n");
    if (running) openBrowser(running);
    setTimeout(() => process.exit(0), 2500);
    return;
  }
  if (await olderVersionRunning(data)) throw new Error("an older Jobhunt is still open. Close its window, then open this one again.");

  let port = null;
  for (const p of PORTS) if (await free(p)) { port = p; break; }
  if (!port) throw new Error(`ports ${PORTS[0]} to ${PORTS.at(-1)} are all in use by other programs.`);

  process.env.JOBHUNT_DATA_DIR = data;
  process.env.PORT = String(port);
  process.env.HOSTNAME = "127.0.0.1";
  process.env.NODE_ENV = "production";

  const { version } = JSON.parse(fs.readFileSync(path.join(appDir, "package.json"), "utf8"));
  const log = path.join(data, "jobhunt.log");
  say(`Jobhunt ${version}\n\nStarting...\n`);
  logTo(log);
  console.log(`\n${new Date().toISOString()} Jobhunt ${version}, Windows ${os.release()}, port ${port}`);

  const address = `http://127.0.0.1:${port}`;
  // A database that needs slow, one-time upgrade steps gets them first, with a page in the browser saying so.
  const upgrade = createRequire(path.join(appDir, "upgrade.cjs"))(path.join(appDir, "upgrade.cjs"));
  let shown = false;
  try {
    if (upgrade.pendingSteps(path.join(data, "jobhunt.db")).length) {
      say("Updating your job database. This happens once and can take a few minutes.\n");
      const upgrading = upgrade.upgradeBeforeStart({ dataDir: data, port, workerFile: path.join(appDir, "upgrade.cjs") });
      await new Promise((r) => setTimeout(r, 400));
      openBrowser(address);
      shown = true;
      await upgrading;
    }
  } catch (e) {
    console.error(`Database update failed: ${e && e.message ? e.message : e}`);
  }
  createRequire(path.join(appDir, "server.js"))(path.join(appDir, "server.js"));

  let up = false;
  for (let i = 0; i < 120 && !(up = await ping(port)); i++) await new Promise((r) => setTimeout(r, 500));
  if (!up) throw new Error(`it did not answer within a minute. The details are in ${log}`);
  url = address;
  // The update page reloads itself into the app once it is up.
  if (!shown) openBrowser(url);
  say(`\nJobhunt is open in your browser: ${url}\nKeep this window open while you use Jobhunt. Close it to quit.\n\nYour data: ${data}\n`);
}

const script = process.argv.findIndex((a, i) => i > 0 && /\.c?js$/i.test(a) && a !== process.execPath);
if (script > 0) {
  const file = path.resolve(process.argv[script]);
  process.argv = [process.execPath, file, ...process.argv.slice(script + 1)];
  createRequire(file)(file);
} else {
  main().catch((e) => {
    say(`\nJobhunt could not start: ${e && e.message ? e.message : e}\nPress Enter to close this window.\n`);
    process.stdin.resume();
    process.stdin.once("data", () => process.exit(1));
  });
}

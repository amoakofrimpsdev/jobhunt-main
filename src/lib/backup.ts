// A daily copy of what the person made themselves: profile, tracker, notes, writing, answers, alerts, resumes and
// which boards they follow. The jobs are left out (they are most of the database and can be read again from the
// boards), except the ones that are tracked or written for. Kept in the data folder, readable by this user only.
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { dataDir, db, transaction } from "./store";

const KEEP = 7;
const NAME = /^\d{4}-\d{2}-\d{2}$/;
const SAFETY = "before-restore";
// Pairing secrets are not copied: a phone or browser is paired again. The rest is the app's own bookkeeping.
const META = "key IN ('profile', 'ai', 'resumeFolder', 'resumeFolderHidden', 'todaySkipped', 'extRecordDemographics')";
const MINE = "id IN (SELECT job_id FROM main.applications UNION SELECT job_id FROM main.documents)";

const root = () => join(dataDir(), "backups");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export function listBackups(): Array<{ name: string; bytes: number }> {
  if (!existsSync(root())) return [];
  return readdirSync(root()).filter((n) => (NAME.test(n) || n === SAFETY) && existsSync(join(root(), n, "jobhunt.db"))).sort().reverse()
    .map((name) => ({ name, bytes: statSync(join(root(), name, "jobhunt.db")).size }));
}

function withFile<T>(file: string, work: () => T): T {
  db().prepare("ATTACH DATABASE ? AS copy").run(file);
  try { return transaction(work); } finally { db().exec("DETACH DATABASE copy"); }
}

export function makeBackup(name = today()): void {
  const d = db();
  // Made beside the real one and renamed when whole, so a crash never leaves half a backup under a good name.
  const part = join(root(), `${name}.part`);
  rmSync(part, { recursive: true, force: true });
  mkdirSync(part, { recursive: true, mode: 0o700 });
  withFile(join(part, "jobhunt.db"), () => {
    for (const t of ["applications", "contacts", "documents", "answers", "alerts", "resumes", "boards", "collections"]) d.exec(`CREATE TABLE copy.${t} AS SELECT * FROM main.${t}`);
    d.exec(`CREATE TABLE copy.meta AS SELECT * FROM main.meta WHERE ${META}`);
    d.exec(`CREATE TABLE copy.jobs AS SELECT * FROM main.jobs WHERE ${MINE}`);
  });
  chmodSync(join(part, "jobhunt.db"), 0o600);
  if (existsSync(join(dataDir(), "resumes"))) cpSync(join(dataDir(), "resumes"), join(part, "resumes"), { recursive: true });
  rmSync(join(root(), name), { recursive: true, force: true });
  renameSync(part, join(root(), name));
  for (const old of listBackups().filter((b) => NAME.test(b.name)).slice(KEEP)) rmSync(join(root(), old.name), { recursive: true });
}

/** Once a day. An empty database is not copied: a week of those would push out the last good backup. */
export function backupIfDue(): void {
  if (existsSync(join(root(), today()))) return;
  const used = db().prepare("SELECT EXISTS (SELECT 1 FROM applications) OR EXISTS (SELECT 1 FROM answers) OR EXISTS (SELECT 1 FROM meta WHERE key = 'profile') AS n").get() as { n: number };
  if (used.n) makeBackup();
}

/**
 * Puts back everything in a backup. Things added since stay; where both have the same thing, the backup's wins. What
 * was there before is kept first, as its own backup.
 */
export function restoreBackup(name: string): void {
  if (!listBackups().some((b) => b.name === name)) throw new Error("That backup is no longer there.");
  const d = db();
  const dir = join(root(), name);
  if (name !== SAFETY) makeBackup(SAFETY);
  withFile(join(dir, "jobhunt.db"), () => {
    // Only columns both sides have: a backup may be from an older version.
    const columns = (t: string, skip: string[] = []) => {
      const of = (schema: string) => (d.prepare(`PRAGMA ${schema}.table_info(${t})`).all() as Array<{ name: string }>).map((c) => c.name);
      const theirs = new Set(of("copy"));
      return of("main").filter((c) => theirs.has(c) && !skip.includes(c));
    };
    const put = (t: string, how: string, skip: string[] = [], where = "") => {
      const c = columns(t, skip).join(", ");
      if (!c) return; // the backup is from before this table
      d.exec(`INSERT OR ${how} INTO main.${t} (${c}) SELECT ${c} FROM copy.${t} AS b ${where}`);
    };
    put("boards", "IGNORE", ["id"]);
    d.exec(`UPDATE main.boards SET (enabled, direct) = (SELECT b.enabled, b.direct FROM copy.boards b WHERE b.ats = boards.ats AND b.slug = boards.slug)
      WHERE EXISTS (SELECT 1 FROM copy.boards b WHERE b.ats = boards.ats AND b.slug = boards.slug)`);
    d.exec("UPDATE main.collections SET enabled = (SELECT c.enabled FROM copy.collections c WHERE c.id = collections.id) WHERE id IN (SELECT id FROM copy.collections)");
    // A board can have another number in a new database: jobs are joined to theirs by provider and name.
    const c = columns("jobs", ["board_id"]);
    d.exec(`INSERT OR IGNORE INTO main.jobs (board_id, ${c.join(", ")}) SELECT mine.id, ${c.map((x) => `j.${x}`).join(", ")} FROM copy.jobs j
      JOIN copy.boards b ON b.id = j.board_id JOIN main.boards mine ON mine.ats = b.ats AND mine.slug = b.slug`);
    put("applications", "REPLACE", [], "WHERE job_id IN (SELECT id FROM main.jobs)");
    put("contacts", "REPLACE", [], "WHERE job_id IN (SELECT id FROM main.jobs)");
    put("answers", "REPLACE");
    put("meta", "REPLACE");
    put("resumes", "REPLACE");
    put("documents", "IGNORE", ["id"], "WHERE NOT EXISTS (SELECT 1 FROM main.documents m WHERE m.job_id = b.job_id AND m.kind = b.kind AND m.content = b.content)");
    put("alerts", "IGNORE", ["id"], "WHERE NOT EXISTS (SELECT 1 FROM main.alerts m WHERE m.name = b.name AND m.filter = b.filter)");
    const move = d.prepare("UPDATE main.resumes SET path = ? WHERE id = ?");
    for (const r of d.prepare("SELECT id, path FROM copy.resumes WHERE source = 'upload'").all() as Array<{ id: string; path: string }>) move.run(join(dataDir(), "resumes", basename(r.path)), r.id);
  });
  if (existsSync(join(dir, "resumes"))) cpSync(join(dir, "resumes"), join(dataDir(), "resumes"), { recursive: true });
}

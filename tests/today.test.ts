// What the person relies on every day: the Today list, applied and Undo, saved jobs read again under newer rules,
// and a backup that really can be put back.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { before, test } from "node:test";
import { EMPTY_PROFILE, type RawJob } from "../src/lib/types";
import { isolate } from "./helpers";

const dir = isolate("today");
let store: typeof import("../src/lib/store");
let ingest: typeof import("../src/lib/ingest");
let ext: typeof import("../src/lib/ext");
let today: typeof import("../src/lib/today");
let backup: typeof import("../src/lib/backup");
let ai: typeof import("../src/lib/ai");

const TEXT = "<p>Python, SQL, React, Docker, AWS and TypeScript. Visa sponsorship is available for qualified candidates.</p>";
let board: { id: number; ats: "greenhouse"; slug: string };
const raw = (id: string, over: Partial<RawJob> = {}): RawJob => ({
  externalId: id, url: `https://boards.greenhouse.io/testco/jobs/${id}`, applyUrl: "", title: "Software Engineer I", company: `Company ${id}`, location: "Seattle, WA",
  descriptionHtml: TEXT, workModel: null, employmentType: null, department: "", postedAt: new Date(Date.now() - 86_400_000).toISOString(), countryCode: null, pay: null, ...over,
});
const id = (n: string) => `greenhouse:testco:${n}`;

before(async () => {
  store = await import("../src/lib/store");
  ingest = await import("../src/lib/ingest");
  ext = await import("../src/lib/ext");
  today = await import("../src/lib/today");
  backup = await import("../src/lib/backup");
  ai = await import("../src/lib/ai");
  for (const c of store.listCollections()) store.setCollectionEnabled(c.id, false);
  store.db().prepare("UPDATE boards SET enabled = 0").run();
  board = { id: store.addBoard("greenhouse", "testco", "Testco"), ats: "greenhouse", slug: "testco" };
  store.saveProfile({ ...EMPTY_PROFILE, name: "Jordan Testwell", targetTitles: ["Software Engineer"], skills: ["python", "sql", "react", "docker", "aws", "typescript"], years: 1, level: "entry", needsSponsorship: true });
  const jobs = [
    ...Array.from({ length: 12 }, (_, i) => raw(`good${i}`)),
    raw("same", { company: "Company good0" }),
    raw("intern", { title: "Software Engineer Intern" }),
    raw("perm", { title: "Software Engineer (PERM - N/A)" }),
    raw("permplace", { location: "PERM - N/A" }),
    raw("somewhere", { location: "Colombo" }),
    raw("nosponsor", { descriptionHtml: "<p>Python, SQL, React, Docker, AWS and TypeScript.</p>" }),
    raw("usperson", { descriptionHtml: `${TEXT}<p>You must be a U.S. person.</p>` }),
    raw("old", { postedAt: "2025-01-01T00:00:00.000Z" }),
    raw("unread", { descriptionHtml: "" }),
    raw("abroad", { location: "Warsaw, Poland" }),
  ].map((j) => ingest.toJobRow(board, j));
  store.saveBoardListing(board.id, jobs);
  ingest.scoreRows(jobs);
});

test("Today is ten jobs the person can get, one per employer, and stays put", () => {
  const first = today.todayJobs();
  assert.equal(first.length, 10);
  assert.ok(first.every((j) => /:(?:good\d+|same)$/.test(j.id)), first.map((j) => j.id).join());
  assert.equal(new Set(first.map((j) => j.company)).size, 10);
  assert.deepEqual(today.todayJobs().map((j) => j.id), first.map((j) => j.id));
  // Sent jobs stay on the list, ticked off; one that is not wanted makes room for another.
  store.track(first[0].id, "applied");
  today.skipToday(first[1].id, true);
  const next = today.todayJobs();
  assert.equal(next.length, 10);
  assert.equal(next[0].status, "applied");
  assert.ok(!next.some((j) => j.id === first[1].id));
  today.skipToday(first[1].id, false);
  assert.ok(today.todayJobs().some((j) => j.id === first[1].id));
});

test("a job the extension marks applied can be taken back, and one further along is left alone", () => {
  const job = id("abroad");
  store.track(job, "saved", "Ask Sam");
  assert.deepEqual(ext.markApplied(job), { ok: true, changed: true, previous: "saved" });
  assert.ok(ext.undoApplied(job, "saved"));
  assert.equal(store.jobDetail(job)!.status, "saved");
  assert.equal(store.jobDetail(job)!.notes, "Ask Sam");
  store.track(job, "interviewing");
  assert.equal(ext.markApplied(job)!.changed, false);
  assert.equal(ext.undoApplied(job, null), false);
  assert.equal(store.jobDetail(job)!.status, "interviewing");
  assert.equal(ext.markApplied("no-such-job"), null);
  // Only a plain Yes or No is kept as the general visa answer.
  assert.equal(ext.recordAnswers([{ key: "work_authorized", label: "Authorized?", value: "I will require H-1B sponsorship" }], "x"), 0);
});

test("saved jobs are read again when the rules change", async () => {
  // As an older version would have left it: no blocker, and a score that says apply.
  store.db().prepare("UPDATE jobs SET blocker = NULL, blocker_text = NULL, evidence = '{}' WHERE id = ?").run(id("usperson"));
  store.db().prepare("UPDATE matches SET score = 100 WHERE job_id = ?").run(id("usperson"));
  assert.equal(await ingest.recheckJobs(), 1);
  const job = store.jobDetail(id("usperson"))!;
  assert.equal(job.blocker, "restricted");
  assert.equal(job.match!.score, 20);
  assert.equal((store.db().prepare("SELECT score FROM matches WHERE job_id = ?").get(id("usperson")) as { score: number }).score, 20);
  assert.equal(await ingest.recheckJobs(), 0, "once per version");
});

test("a backup puts back the profile, tracker, notes and answers, even into a new database", () => {
  store.track(id("good3"), "offer", "Call Ana on Monday");
  ext.recordAnswers([{ key: "email", label: "Email", value: "jordan@example.com" }], "x");
  store.setMeta("extToken", "secret-pairing-code");
  backup.makeBackup("2026-01-02");
  const before = store.tracked().map((t) => [t.id, t.status, t.notes]).sort();

  store.track(id("good3"), null);
  store.db().exec("DELETE FROM answers; DELETE FROM meta WHERE key = 'profile'; DELETE FROM applications; DELETE FROM jobs; DELETE FROM boards WHERE slug = 'testco'");
  // The board comes back under another number.
  store.addBoard("greenhouse", "another", "Another");
  backup.restoreBackup("2026-01-02");
  assert.deepEqual(store.tracked().map((t) => [t.id, t.status, t.notes]).sort(), before);
  assert.equal(store.getProfile().name, "Jordan Testwell");
  assert.equal((store.db().prepare("SELECT value FROM answers WHERE key = 'email'").get() as { value: string }).value, "jordan@example.com");
  assert.ok(backup.listBackups().some((b) => b.name === "before-restore"));
  assert.throws(() => backup.restoreBackup("../../etc"));

  const sqlite = process.getBuiltinModule("node:sqlite");
  const copy = new sqlite.DatabaseSync(join(dir, "backups", "2026-01-02", "jobhunt.db"), { readOnly: true });
  assert.equal((copy.prepare("SELECT COUNT(*) AS n FROM meta WHERE value LIKE '%secret-pairing-code%'").get() as { n: number }).n, 0, "pairing codes are not copied");
  copy.close();
});

test("someone written to is kept, brought up once after a week, and backed up", async () => {
  const contacts = await import("../src/lib/contacts");
  store.addBoard("greenhouse", "peopleco", "Peopleco");
  const b = { id: (store.db().prepare("SELECT id FROM boards WHERE slug = 'peopleco'").get() as { id: number }).id, ats: "greenhouse" as const, slug: "peopleco" };
  const row = ingest.toJobRow(b, raw("1", { company: "Peopleco", descriptionHtml: "<p>Reports to the Head of Platform.</p>" }));
  store.saveBoardListing(b.id, [row]);
  const job = row.id;
  assert.equal(contacts.addContact("nothing", "peer", ""), false);
  assert.equal(contacts.addContact(job, "peer", "Sam Example"), true);
  // The job is in the tracker now, so a refresh never clears it out.
  assert.equal(store.jobDetail(job)!.status, "saved");
  const people = contacts.peopleFor(job)!;
  assert.equal(people.steps.find((s) => s.key === "manager")!.searches[0].label, "Head of Platform");
  assert.equal(people.contacts[0].name, "Sam Example");
  const week = Date.now() + 7 * 86_400_000 + 1000;
  assert.equal(contacts.dueContacts().length, 0);
  assert.deepEqual(contacts.dueContacts(week).map((c) => [c.name, c.company]), [["Sam Example", "Peopleco"]]);
  store.track(job, "rejected");
  assert.equal(contacts.dueContacts(week).length, 0);
  store.track(job, "applied");
  backup.makeBackup("2026-02-02");
  contacts.removeContact(people.contacts[0].id);
  assert.equal(contacts.dueContacts(week).length, 0);
  backup.restoreBackup("2026-02-02");
  assert.equal(contacts.dueContacts(week).length, 1);
  contacts.setContactDone(people.contacts[0].id, true);
  assert.equal(contacts.dueContacts(week).length, 0);
  // A backup from before this table still goes back.
  const sqlite = process.getBuiltinModule("node:sqlite");
  const old = new sqlite.DatabaseSync(join(dir, "backups", "2026-02-02", "jobhunt.db"));
  old.exec("DROP TABLE contacts");
  old.close();
  backup.restoreBackup("2026-02-02");
});

test("a resume tailored for one employer is not sent to another", async () => {
  const { resumeFits } = await import("../src/lib/resumes");
  const add = store.db().prepare("INSERT INTO resumes (id, name, source, path, text, skills, titles, years, added_at) VALUES (?, ?, 'upload', '', 'x', '[\"python\"]', '[\"Software Engineer\"]', 1, '')");
  add.run("a", "Jordan Testwell.docx");
  add.run("b", "Jordan Testwell - Tailored resume - Acme Inc.docx");
  const job = { company: "Globex", title: "Software Engineer", family: "software", level: "entry", yearsMin: 1, skills: ["python", "sql", "react"], blocker: null };
  assert.deepEqual(resumeFits(job, null).map((r) => r.id), ["a"]);
  assert.deepEqual(resumeFits({ ...job, company: "Acme" }, null).map((r) => r.id).sort(), ["a", "b"]);
});

test("only the last seven days are kept", () => {
  for (let i = 1; i <= 9; i++) backup.makeBackup(`2026-03-0${i}`);
  const days = backup.listBackups().map((b) => b.name).filter((n) => n.startsWith("2026"));
  assert.deepEqual(days, [9, 8, 7, 6, 5, 4, 3].map((i) => `2026-03-0${i}`));
  rmSync(join(dir, "backups"), { recursive: true });
});

test("writing that names an employer or title the resume does not have is flagged", () => {
  const brief = { jobId: "x", title: "Backend Engineer", company: "Acme Robotics", location: "", applyUrl: "", posting: "Join Acme Robotics.", resumeName: null, resume: "Jordan Testwell\nSoftware Engineer Intern, Northwind Traders\nBuilt dashboards in Python." };
  assert.deepEqual(ai.unsupportedClaims("resume", "JORDAN TESTWELL\nSoftware Engineer Intern, Northwind Traders\nBuilt dashboards in Python.", brief), []);
  assert.match(ai.unsupportedClaims("resume", "Senior Platform Engineer, Globex Corporation\nBuilt dashboards.", brief)[0], /Senior Platform Engineer, Globex Corporation/);
  assert.deepEqual(ai.unsupportedClaims("cover", "Dear Hiring Manager,\nI want to join Acme Robotics.", brief), []);
});

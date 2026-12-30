// The people the person wrote to about a job, and the one reminder to write again. Jobhunt sends nothing itself.
import { randomUUID } from "node:crypto";
import { pastIn, peopleSteps, type Past } from "./people";
import { db, getProfile, jobDetail, track } from "./store";
import { htmlToText } from "./text";
import type { Contact, DueContact, PeopleStep } from "./types";

const FOLLOW_UP_AFTER = 7 * 86_400_000;
type Row = Record<string, string | null>;
const contact = (r: Row): Contact => ({ id: r.id!, jobId: r.job_id!, kind: r.kind!, name: r.name!, sentAt: r.sent_at!, doneAt: r.done_at });

/** What the resumes say, for whatever the person has not set themselves. */
export function pastFromResumes(): Past {
  return pastIn((db().prepare("SELECT text FROM resumes").all() as Array<{ text: string }>).map((r) => r.text));
}

export function peopleFor(jobId: string): { steps: PeopleStep[]; contacts: Contact[] } | null {
  const job = jobDetail(jobId);
  if (!job) return null;
  const { schools, employers } = getProfile();
  const found = schools && employers ? { schools, employers } : pastFromResumes();
  const steps = peopleSteps({
    company: job.company, title: job.title, department: job.department, posting: htmlToText(job.descriptionHtml),
    skills: job.skills.filter((s) => s.have).map((s) => s.name), applied: job.status !== null && job.status !== "saved",
  }, { schools: schools ?? found.schools, employers: employers ?? found.employers });
  const contacts = (db().prepare("SELECT * FROM contacts WHERE job_id = ? ORDER BY sent_at DESC").all(jobId) as Row[]).map(contact);
  return { steps, contacts };
}

/** False when the job is not in the database. The job goes into the tracker, which also keeps it from being cleared out. */
export function addContact(jobId: string, kind: string, name: string): boolean {
  const job = jobDetail(jobId);
  if (!job) return false;
  if (job.status === null) track(jobId, "saved");
  db().prepare("INSERT INTO contacts (id, job_id, kind, name, sent_at) VALUES (?, ?, ?, ?, ?)").run(randomUUID(), jobId, kind, name, new Date().toISOString());
  return true;
}

/** Answered, or written to a second time: either way there is nothing more to remind about. */
export function setContactDone(id: string, done: boolean): void {
  db().prepare("UPDATE contacts SET done_at = ? WHERE id = ?").run(done ? new Date().toISOString() : null, id);
}

export function removeContact(id: string): void {
  db().prepare("DELETE FROM contacts WHERE id = ?").run(id);
}

/** Written to a week ago or more, with nothing since, about a job that is still in play. */
export function dueContacts(now = Date.now()): DueContact[] {
  const rows = db().prepare(`SELECT c.*, j.title, j.company FROM contacts c JOIN jobs j ON j.id = c.job_id LEFT JOIN applications a ON a.job_id = c.job_id
    WHERE c.done_at IS NULL AND c.sent_at <= ? AND j.closed_at IS NULL AND COALESCE(a.status, 'saved') NOT IN ('rejected', 'archived', 'offer')
    ORDER BY c.sent_at LIMIT 20`).all(new Date(now - FOLLOW_UP_AFTER).toISOString()) as Row[];
  return rows.map((r) => ({ ...contact(r), title: r.title!, company: r.company! }));
}

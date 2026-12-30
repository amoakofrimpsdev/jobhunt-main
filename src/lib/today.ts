// Today: ten jobs worth an application, picked once a day so the list does not move while it is worked through. A
// short list on purpose: people who send a few fitting applications a day hear back more often than people who send
// a hundred. Each one is open, recent, read in full, at a different employer, and not closed to the person.
import { companyKey } from "./company";
import { resumeFits } from "./resumes";
import { cardsById, feed, getMeta, getProfile, jobScoringFacts, profileReady, setMeta } from "./store";
import type { JobCard, Profile, ResumeFit } from "./types";

export const TODAY_SIZE = 10;
const MIN_SCORE = 65;
export type TodayJob = JobCard & { resume: Pick<ResumeFit, "id" | "name" | "score"> | null };

type Saved = { date: string; ids: string[] };
const dateKey = () => new Date().toDateString();
const skipped = () => getMeta<string[]>("todaySkipped", []);
const sent = (j: JobCard) => j.status !== null && j.status !== "saved";

/** Whether the job can be got and sent today. For someone who needs a visa: an employer with a record of sponsoring. */
function sendable(j: JobCard, p: Profile): boolean {
  if (j.closedAt || j.perm || j.unread || (j.level === "intern" && p.level !== "intern")) return false;
  // A place no country could be read from is as likely abroad; a bare "Remote" is fine.
  if (p.region !== "any" || p.needsSponsorship) if (j.country === "unknown" && !/remote/i.test(j.location)) return false;
  return !p.needsSponsorship || (!j.blocker && (j.sponsorship === "yes" || j.h1bFilings > 0 || j.capExempt || (j.ukSponsor && j.country !== "US")));
}

export function todayJobs(): TodayJob[] {
  const p = getProfile();
  if (!profileReady(p)) return [];
  const saved = getMeta<Saved | null>("today", null);
  const drop = new Set(skipped());
  const jobs = cardsById(saved?.date === dateKey() ? saved.ids : []).filter((j) => sent(j) || (sendable(j, p) && !drop.has(j.id)));
  const have = new Set(jobs.map((j) => j.id));
  const employers = new Set(jobs.map((j) => companyKey(j.company)));
  // Sponsor records exist only for the US and the UK. Looking everywhere with a visa need means the US here.
  const region = p.region === "any" && p.needsSponsorship ? "us" : p.region;
  // shortcut: looks through the best 600 only, raise it if someone's list keeps coming up short.
  const pool = jobs.length < TODAY_SIZE ? feed({ region, hideBlocked: p.needsSponsorship, postedWithinDays: 30, minScore: MIN_SCORE, sort: "recommended", limit: 600 }).jobs : [];
  for (const j of pool) {
    const employer = companyKey(j.company);
    if (jobs.length >= TODAY_SIZE || have.has(j.id) || drop.has(j.id) || employers.has(employer) || !sendable(j, p)) continue;
    jobs.push(j);
    employers.add(employer);
  }
  const ids = jobs.map((j) => j.id);
  if (saved?.date !== dateKey() || saved.ids.join() !== ids.join()) setMeta("today", { date: dateKey(), ids });
  return jobs.map((j) => {
    const facts = jobScoringFacts(j.id);
    const best = facts ? resumeFits(facts, j.match?.score ?? null)[0] : undefined;
    return { ...j, resume: best ? { id: best.id, name: best.name, score: best.score } : null };
  });
}

/** Takes a job off Today for good (it stays among all jobs), or puts it back at the end of the list. */
export function skipToday(id: string, skip: boolean): void {
  setMeta("todaySkipped", [...skipped().filter((x) => x !== id), ...(skip ? [id] : [])].slice(-2000));
  const saved = getMeta<Saved | null>("today", null);
  if (!skip && saved?.date === dateKey() && !saved.ids.includes(id)) setMeta("today", { ...saved, ids: [...saved.ids.slice(0, TODAY_SIZE - 1), id] });
}

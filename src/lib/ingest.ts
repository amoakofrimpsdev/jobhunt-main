// Reading boards into the store: fetch, parse each posting's facts once, save, then score everything.
import { capExemptLikely, h1bFilings, ukSponsorLikely } from "./company";
import { SCORE_VERSION, scoreJob, scorerFor } from "./match";
import { countryOf, employmentTypeOf, levelOfTitle, levelOfYears, payFromText, workModelOf, yearsRequired } from "./parse/facts";
import { parseStatements, visaBlocker } from "./parse/statements";
import { Maintenance } from "./http";
import { fetchBoard, isSlowAts } from "./sources";
import { fetchPosting, SHARED_HOST } from "./sources-more";
import { getMeta, getProfile, jobsForScoring, listBoards, profileReady, recordBoardRun, saveBoardListing, saveMatches, setMeta, type JobRow, heldPostingIds, unreadPosting, activeBoardIds, deleteClosedJobs, heldPostings, jobScoringFacts, needsScoring, saveFacts, topScoredIds, type HeldPosting } from "./store";
import { familyOfTitle, scanSkills } from "./taxonomy";
import { htmlToText, sanitizeHtml } from "./text";
import type { Board, Match, RawJob } from "./types";

/** Bumped when the rules that read a posting change: jobs already held are then read again (recheckJobs). */
export const RULES_VERSION = 2;

const PERM_AD = /\bPERM\b|\b(?:labor\s+certification|20\s?CFR\s?656)\b/;

/** What a posting's own words say: the part of a job that changes when the reading rules do. */
function readFacts(title: string, location: string, text: string, family: string | null) {
  const statements = parseStatements(text);
  const blocker = visaBlocker(title, text, statements);
  const years = yearsRequired(text);
  const evidence: Record<string, string> = { ...statements.evidence };
  if (years) evidence.years = years.evidence;
  // A notice an employer must publish while filing for someone's green card: the job is already that person's.
  const perm = PERM_AD.test(title) ? title : PERM_AD.test(location) ? location : PERM_AD.exec(text.replace(/\bPERM\b(?=\s+(?:employee|position|role|staff))/g, ""))?.[0];
  if (perm) evidence.perm = perm;
  return {
    level: levelOfTitle(title) ?? (years ? levelOfYears(years.min) : null),
    yearsMin: years?.min ?? null,
    skills: scanSkills(`${title}\n${text}`, family).slice(0, 20),
    sponsorship: statements.sponsorship,
    eVerify: statements.eVerify,
    blocker: blocker?.reason ?? null,
    blockerText: blocker?.text ?? null,
    evidence,
  };
}

export function toJobRow(board: Pick<Board, "id" | "ats" | "slug">, raw: RawJob): JobRow {
  const text = htmlToText(raw.descriptionHtml);
  const family = familyOfTitle(raw.title)?.family ?? null;
  const pay = raw.pay ?? payFromText(text);
  return {
    ...readFacts(raw.title, raw.location, text, family),
    id: `${board.ats}:${board.slug}:${raw.externalId}`,
    boardId: board.id,
    ats: board.ats,
    url: raw.url,
    applyUrl: raw.applyUrl,
    title: raw.title,
    company: raw.company,
    location: raw.location,
    country: countryOf(raw.location, raw.countryCode),
    workModel: workModelOf(raw.workModel, raw.location, text),
    employmentType: employmentTypeOf(raw.employmentType, raw.title),
    department: raw.department,
    family,
    payMin: pay?.min ?? null,
    payMax: pay?.max ?? null,
    payCurrency: pay?.currency ?? null,
    payPeriod: pay?.period ?? null,
    postedAt: raw.postedAt,
    descriptionHtml: sanitizeHtml(raw.descriptionHtml),
    h1bFilings: h1bFilings(raw.company),
    capExempt: capExemptLikely(raw.company),
    ukSponsor: ukSponsorLikely(raw.company),
  };
}

const pause = () => new Promise<void>((r) => setImmediate(r));

/** Scores postings that were just written, straight from their rows: nothing is read back from the database. */
export function scoreRows(rows: JobRow[]): void {
  const profile = getProfile();
  if (!rows.length || !profileReady(profile)) return;
  const scorer = scorerFor(profile);
  const out: Array<{ jobId: string; match: Match }> = [];
  for (const j of rows) {
    const match = scoreJob(scorer, j);
    if (match) out.push({ jobId: j.id, match });
  }
  saveMatches(out, false);
}

const SCORE_PAGE = 1500;
let scoring: Promise<number> | null = null;
let scoreAgain: boolean | null = null;

/**
 * Scores open postings against the saved profile: all of them after the profile changed, otherwise only the ones
 * with no score yet. The work is done a page at a time with a pause between pages, so the screens and the browser
 * extension are answered while it runs. With no usable profile the feed is simply unscored.
 */
/** Jobs closed for this long are deleted unless tracked or written for; without this the database only grows. */
const KEEP_CLOSED_DAYS = 30;

async function forgetClosedJobs(): Promise<void> {
  const before = new Date(Date.now() - KEEP_CLOSED_DAYS * 86_400_000).toISOString();
  try {
    while (deleteClosedJobs(before) > 0) await new Promise((r) => setImmediate(r));
  } catch { /* tried again after the next full refresh */ }
}

export function rescore(everything = false): Promise<number> {
  if (scoring) {
    // One pass at a time: a request that arrives meanwhile runs after it (a full one wins over a partial one).
    scoreAgain = scoreAgain === true || everything;
    return scoring.then(() => scoring ?? 0);
  }
  const pass = async (all: boolean): Promise<number> => {
    const profile = getProfile();
    if (!profileReady(profile)) { saveMatches([], true); return 0; }
    const scorer = scorerFor(profile);
    const boards = activeBoardIds();
    let scored = 0;
    // A few boards at a time, about SCORE_PAGE jobs, then a pause: the screens are answered in between.
    for (let i = 0; i < boards.length;) {
      let rows: ReturnType<typeof jobsForScoring> = [];
      while (i < boards.length && rows.length < SCORE_PAGE) {
        const more = jobsForScoring(!all, [boards[i++]]);
        rows = rows.length ? rows.concat(more) : more;
      }
      const out: Array<{ jobId: string; match: Match }> = [];
      const none: string[] = [];
      for (const j of rows) {
        const match = scoreJob(scorer, j);
        if (match) out.push({ jobId: j.id, match });
        else none.push(j.id);
      }
      saveMatches(out, false, all ? none : []);
      scored += out.length;
      await pause();
    }
    return scored;
  };
  scoring = pass(everything).finally(() => {
    scoring = null;
    if (scoreAgain !== null) { const all = scoreAgain; scoreAgain = null; void rescore(all); }
  });
  return scoring;
}

const RECHECK_BATCH = 25;

/**
 * Reads the held text of every open job again when the reading rules have changed: most boards' postings would keep
 * the old reading until the employer edits them. The best matches go first, then the rest in the order they are
 * stored. It takes a while on a large database, so it runs a few jobs at a time and picks up where it stopped.
 */
export async function recheckJobs(): Promise<number> {
  if (getMeta<number>("rulesVersion", 1) === RULES_VERSION) return 0;
  let changed = 0;
  const readAgain = (held: HeldPosting[]) => {
    const ids = saveFacts(held.map((h) => ({ held: h, facts: readFacts(h.title, h.location, htmlToText(h.html), h.family) })));
    const scorer = scorerFor(getProfile());
    const matches = ids.flatMap((id) => { const facts = jobScoringFacts(id); const match = facts && scoreJob(scorer, facts); return match ? [{ jobId: id, match }] : []; });
    if (matches.length) saveMatches(matches, false);
    changed += ids.length;
  };
  const saved = getMeta<{ version: number; after: number } | null>("rulesCursor", null);
  let after = saved?.version === RULES_VERSION ? saved.after : -1;
  if (after < 0) {
    const top = topScoredIds(20_000);
    for (let i = 0; i < top.length; i += RECHECK_BATCH) { readAgain(heldPostings(top.slice(i, i + RECHECK_BATCH))); await pause(); }
    after = 0;
  }
  for (let batch = 1; ; batch++) {
    const held = heldPostings({ after, limit: RECHECK_BATCH });
    if (!held.length) break;
    readAgain(held);
    after = held[held.length - 1].rowid;
    if (batch % 40 === 0) setMeta("rulesCursor", { version: RULES_VERSION, after });
    // Left idle for part of the time, so a laptop stays cool and the screens stay quick.
    await new Promise((r) => setTimeout(r, 10));
  }
  setMeta("rulesVersion", RULES_VERSION);
  return changed;
}

/** At start: brings scores and facts made by older rules up to date, in the background. */
export async function upgradeJobs(): Promise<void> {
  if (getMeta<number>("scoreVersion", 1) !== SCORE_VERSION) { await rescore(true); setMeta("scoreVersion", SCORE_VERSION); }
  else if (needsScoring()) await rescore();
  await recheckJobs();
}

const reading = new Map<string, Promise<boolean>>();

/**
 * Reads the text of one posting that was saved from its board's list alone, so that opening a job shows what the
 * posting really says (and whether it rules out sponsorship) without waiting for the board's next runs. True when
 * the text arrived.
 */
export function readPosting(id: string): Promise<boolean> {
  const running = reading.get(id);
  if (running) return running;
  const held = unreadPosting(id);
  if (!held) return Promise.resolve(false);
  const work = (async () => {
    try {
      const raw = await fetchPosting(held.board.ats, held.board.slug, held.raw.company || held.board.name, held.raw);
      if (!raw) return false;
      const row = toJobRow(held.board, { ...raw, externalId: held.raw.externalId });
      saveBoardListing(held.board.id, [row], false);
      scoreRows([row]);
      return true;
    } catch {
      // The board did not answer: the job stays as it was and is read on a later run.
      return false;
    } finally {
      reading.delete(id);
    }
  })();
  reading.set(id, work);
  return work;
}

const SLOW_EVERY_MS = 20 * 3_600_000;
const SLOW_AT_ONCE = 8;

export type RefreshStatus = {
  running: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  done: number;
  total: number;
  added: number;
  closed: number;
  failed: number;
  current: string | null;
  /** When every enabled board was last read in one run. */
  lastFullAt: string | null;
};

const IDLE: RefreshStatus = { running: false, startedAt: null, finishedAt: null, done: 0, total: 0, added: 0, closed: 0, failed: 0, current: null, lastFullAt: null };
const g = globalThis as unknown as { __jobhuntRefresh?: RefreshStatus };

export function refreshStatus(): RefreshStatus {
  // A run lives in this process: one the database remembers as running after a restart is over.
  const status = g.__jobhuntRefresh ?? { ...getMeta<RefreshStatus>("refresh", IDLE), running: false };
  return { ...status, lastFullAt: getMeta<string | null>("lastFullRefresh", null) };
}

/** Starts reading the given boards (default: every enabled board) and returns at once; refreshStatus() follows it. */
export function startRefresh(boardIds?: number[]): RefreshStatus {
  if (g.__jobhuntRefresh?.running) return g.__jobhuntRefresh;
  // The providers that need a request per posting are read once a day; asking for a board by name always reads it.
  const due = (b: Board) => !isSlowAts(b.ats) || b.lastOk !== true || !b.lastRunAt || Date.now() - Date.parse(b.lastRunAt) > SLOW_EVERY_MS;
  const boards = listBoards().filter((b) => b.ats !== "manual" && (boardIds ? boardIds.includes(b.id) : b.active && due(b)));
  const status: RefreshStatus = { ...IDLE, running: true, startedAt: new Date().toISOString(), total: boards.length };
  g.__jobhuntRefresh = status;

  let lastScored = Date.now();
  // Providers found down for maintenance in this run: their other boards are not asked.
  const down = new Map<string, string>();
  const readBoard = async (b: Board) => {
    status.current = b.name;
    const skip = down.get(b.ats);
    if (skip) { status.failed++; status.done++; recordBoardRun(b.id, false, skip); return; }
    try {
      const listing = await fetchBoard(b.ats, b.slug, b.name, isSlowAts(b.ats) ? heldPostingIds(b) : undefined);
      const raw = listing.jobs;
      // Reading a posting's facts is plain computing: a pause every few postings lets the screens be answered
      // while a large board is being read.
      const rows: JobRow[] = [];
      for (const j of raw) {
        if (j.title && j.url) rows.push(toJobRow(b, j));
        if (rows.length % 25 === 0) await pause();
      }
      const result = saveBoardListing(b.id, rows, !listing.partial, listing.seenIds.map((id) => `${b.ats}:${b.slug}:${id}`));
      // Scored as they are saved, a few hundred at a time: no pass over the whole database while boards are read.
      const fresh = rows.filter((r) => result.written.has(r.id));
      for (let i = 0; i < fresh.length; i += 500) { scoreRows(fresh.slice(i, i + 500)); await pause(); }
      status.added += result.added;
      status.closed += result.closed;
      recordBoardRun(b.id, true, null);
    } catch (e) {
      // A board that fails closes nothing: its postings stay as they were.
      status.failed++;
      if (e instanceof Maintenance) down.set(b.ats, e.message);
      recordBoardRun(b.id, false, e instanceof Error ? e.message : String(e));
    }
    status.done++;
    if (Date.now() - lastScored > 30_000) {
      lastScored = Date.now();
      // A full read can take hours now that some providers need a request per posting: alerts do not wait for its end.
      void import("./alerts").then((m) => m.runAlerts()).catch(() => undefined);
    }
  };

  // A provider that serves every employer from one host is read one board at a time (one request a second to that
  // host); the providers run side by side. Where each employer has a host of its own, several boards are read at
  // once, each still at one request a second.
  const queues = new Map<string, Board[]>();
  const perEmployer: Board[] = [];
  for (const b of boards) {
    if (isSlowAts(b.ats) && !SHARED_HOST.has(b.ats)) perEmployer.push(b);
    else queues.set(b.ats, [...(queues.get(b.ats) ?? []), b]);
  }
  const workers = [...queues.values()].map(async (queue) => { for (const b of queue) await readBoard(b); });
  for (let i = 0; i < SLOW_AT_ONCE; i++) workers.push((async () => { for (let b = perEmployer.shift(); b; b = perEmployer.shift()) await readBoard(b); })());
  void Promise.all(workers)
    .catch(() => undefined)
    // Anything left without a score (a board switched on mid-run) is caught here.
    .then(() => rescore().catch(() => 0))
    .then(() => {
      // Alerts look at what this run brought in, after it has been scored.
      void import("./alerts").then((m) => m.runAlerts()).catch(() => undefined);
      status.running = false;
      status.current = null;
      status.finishedAt = new Date().toISOString();
      setMeta("refresh", status);
      if (!boardIds) {
        setMeta("lastFullRefresh", status.finishedAt);
        void forgetClosedJobs();
        // Once a week each collection's own site is read for employers it has added; their boards are then read.
        void import("./collections").then((m) => m.checkDueCollections()).then((added) => {
          if (added > 0) startRefresh(listBoards().filter((b) => b.active && !b.lastRunAt).map((b) => b.id));
        }).catch(() => undefined);
      }
    });
  return status;
}

"use client";

import Link from "next/link";
import { ArrowRight, Check, ExternalLink, FileText, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { FollowUps } from "@/components/FollowUps";
import { MatchRing, VisaBadges } from "@/components/JobCard";
import { JobDrawer } from "@/components/JobDrawer";
import { api, payLabel, postedLabel, REFRESHED_EVENT, refreshIfStale, STATUS_LABEL, WORK_LABEL } from "@/lib/client";
import type { RefreshStatus } from "@/lib/ingest";
import type { TodayJob } from "@/lib/today";
import type { TrackStatus } from "@/lib/types";

type Answer = { jobs: TodayJob[]; openJobs: number; refresh: RefreshStatus; profile: { ready: boolean; name: string; needsSponsorship: boolean } };
type Undo = { text: string; run: () => Promise<unknown> };

const isSent = (j: TodayJob) => j.status !== null && j.status !== "saved";
const setStatus = (jobId: string, status: TrackStatus | null) => api("/api/track", { method: "POST", body: JSON.stringify({ jobId, status }) });
const skip = (jobId: string, on: boolean) => api<Answer>("/api/today", { method: "POST", body: JSON.stringify({ jobId, skip: on }) });

export default function Today() {
  const [data, setData] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);
  const [undo, setUndo] = useState<Undo | null>(null);
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    lastLoad.current = Date.now();
    try {
      const d = await api<Answer>("/api/today");
      setData(d);
      setError(null);
      await refreshIfStale(d.refresh, d.openJobs);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    // Back from the application: the browser extension may have marked it applied meanwhile.
    const onFocus = () => void load();
    const onRefreshed = (e: Event) => {
      if ((e as CustomEvent<RefreshStatus | undefined>).detail?.running && Date.now() - lastLoad.current < 20_000) return;
      void load();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener(REFRESHED_EVENT, onRefreshed);
    return () => { clearTimeout(first); window.removeEventListener("focus", onFocus); window.removeEventListener(REFRESHED_EVENT, onRefreshed); };
  }, [load]);

  async function act(work: () => Promise<unknown>, after: Undo | null) {
    try {
      await work();
      setUndo(after);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    await load();
  }

  const applied = (j: TodayJob) => act(() => setStatus(j.id, "applied"), { text: `${j.title} at ${j.company} is marked as applied.`, run: () => setStatus(j.id, j.status) });
  const notForMe = (j: TodayJob) => act(() => skip(j.id, true), { text: `${j.title} at ${j.company} is off your list.`, run: () => skip(j.id, false) });

  const jobs = data?.jobs ?? [];
  const done = jobs.filter(isSent).length;
  const reading = data?.refresh.running ?? false;

  return (
    <main className="mx-auto max-w-[920px] px-4 pb-24 sm:px-6">
      <section className="pt-12">
        {/* The page is prerendered: today's date is only right once it runs in the browser. */}
        <p className="eyebrow text-muted">{data ? new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) : "Today"}</p>
        <h1 className="display mt-3 text-[38px] sm:text-[52px]">
          {!data ? "Picking today's jobs…" : !jobs.length ? "Nothing to send yet." : done === jobs.length ? "That's today done." : jobs.length === 1 ? "One job you can actually get." : `${jobs.length} jobs you can actually get.`}
        </h1>
        {data && jobs.length > 0 && (
          <>
            <p className="mt-3 max-w-xl text-[15px] text-body">
              Open, posted in the last 30 days, one per employer{data.profile.needsSponsorship ? ", with a record of sponsoring and nothing in the posting that rules out a visa" : ""}. The list stays put until tomorrow.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-strong" role="progressbar" aria-label="Applications sent today" aria-valuemin={0} aria-valuemax={jobs.length} aria-valuenow={done}>
                <div className="h-full rounded-full bg-teal transition-[width] duration-500" style={{ width: `${(100 * done) / jobs.length}%` }} />
              </div>
              <span className="text-[13px] font-semibold text-ink">{done} of {jobs.length} sent</span>
            </div>
          </>
        )}
      </section>

      {error && <p className="mt-6 rounded-lg bg-[#ffe0dc] px-4 py-3 text-[14px] text-[#8a1f14]" role="alert">{error}</p>}
      <FollowUps onOpen={setOpen} changed={open} />
      {!data && !error && <div className="mt-8 space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[132px] animate-pulse rounded-lg bg-surface-card" />)}</div>}

      {data && !jobs.length && (
        <div className="mt-8 rounded-xl bg-surface-card p-8">
          <p className="max-w-lg text-[15px]">
            {!data.profile.ready ? "Add your resume or a target job title, and ten jobs that fit you show up here every day."
              : reading ? "Jobhunt is reading the employers' boards. Jobs show up here as they are found."
              : "No recent job fits well enough today. Everything else is under Jobs."}
          </p>
          <Link href={data.profile.ready ? "/jobs" : "/profile"} className="btn btn-primary mt-5">{data.profile.ready ? "See all jobs" : "Set up your profile"} <ArrowRight size={15} /></Link>
        </div>
      )}

      <ol className="mt-8 space-y-3">
        {jobs.map((job) => {
          const sent = isSent(job);
          const pay = payLabel(job);
          return (
            <li key={job.id} className={`card flex gap-4 p-4 sm:p-5 ${sent ? "opacity-60" : ""}`}>
              <div className="hidden sm:block"><MatchRing match={job.match} /></div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[17px] font-semibold leading-snug text-ink"><button className="text-left hover:underline" onClick={() => setOpen(job.id)}>{job.title}</button></h2>
                <p className="mt-0.5 text-[14px]">
                  <span className="font-medium text-ink">{job.company}</span>
                  <span className="text-muted">{job.location && ` · ${job.location}`} · {postedLabel(job)}</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {job.workModel && <span className="badge">{WORK_LABEL[job.workModel]}</span>}
                  {pay && <span className="badge badge-ochre">{pay}</span>}
                  <VisaBadges job={job} />
                </div>
                {job.resume && !sent && <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted"><FileText size={14} className="shrink-0" /><span className="truncate">Send {job.resume.name}</span></p>}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {sent ? (
                    <span className="flex items-center gap-1.5 text-[14px] font-semibold text-teal"><Check size={16} /> {STATUS_LABEL[job.status!]}</span>
                  ) : (
                    <>
                      <a className={`btn ${opened.includes(job.id) ? "btn-secondary" : "btn-primary"}`} href={job.url} target="_blank" rel="noreferrer" onClick={() => setOpened((o) => [...o, job.id])}>
                        {opened.includes(job.id) ? "Open again" : "Apply"} <ExternalLink size={14} />
                      </a>
                      <button className={`btn ${opened.includes(job.id) ? "btn-primary" : "btn-quiet"}`} onClick={() => applied(job)}><Check size={15} /> I applied</button>
                      <button className="btn btn-quiet" onClick={() => notForMe(job)}><X size={15} /> Not for me</button>
                    </>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {jobs.length > 0 && <p className="mt-8 text-[13px] text-muted">With the browser extension, the form is filled for you and the job is marked applied once the site confirms it. <Link href="/jobs" className="font-semibold text-ink underline">See all jobs</Link></p>}

      {undo && (
        <div className="fixed inset-x-4 bottom-20 z-30 mx-auto flex max-w-lg animate-rise items-center gap-3 rounded-xl bg-ink px-4 py-3 text-[14px] text-white shadow-2xl sm:bottom-6" role="status">
          <span className="min-w-0 flex-1">{undo.text}</span>
          <button className="font-semibold underline" onClick={() => act(undo.run, null)}>Undo</button>
          <button aria-label="Dismiss" onClick={() => setUndo(null)}><X size={16} /></button>
        </div>
      )}

      <JobDrawer id={open} onClose={() => { setOpen(null); void load(); }} onChanged={load} />
    </main>
  );
}

"use client";

import { Check, Copy, ExternalLink, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ago, api } from "@/lib/client";
import type { Contact, PeopleStep } from "@/lib/types";

type Answer = { steps: PeopleStep[]; contacts: Contact[] };

/** Who to write to about a job, in order, and who has been written to. */
export function People({ jobId, company, status, onChanged }: { jobId: string; company: string; status: string | null; onChanged: () => void }) {
  const [data, setData] = useState<Answer | null>(null);
  const [open, setOpen] = useState<string>("known");
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<Answer>(`/api/people?jobId=${encodeURIComponent(jobId)}`).then(setData).catch((e: Error) => setError(e.message)), [jobId]);
  // Read again when the job's status changes: the notes say "I just applied" once it is so.
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load, status]);

  async function act(work: () => Promise<unknown>) {
    setError(null);
    try { await work(); await load(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  const sent = (kind: string) => act(async () => {
    await api("/api/people", { method: "POST", body: JSON.stringify({ jobId, kind, name }) });
    setName("");
    onChanged();
  });
  const note = (s: PeopleStep) => s.message.replace("Hi [name]", name.trim() ? `Hi ${name.trim().split(/\s+/)[0]}` : "Hi");
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); } catch { setError("The note could not be copied. Select the text and copy it."); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (!data) return error ? <p className="mt-6 text-[14px] text-error" role="alert">{error}</p> : <div className="mt-6 h-[320px] animate-pulse rounded-xl bg-surface-card" />;
  if (!data.steps.length) return null;
  const hasPast = data.steps.some((s) => s.key === "school" || s.key === "coworker");
  return (
    <section className="mt-6 rounded-xl bg-lavender p-6 text-ink">
      <h3 className="flex items-center gap-2 text-[13px] font-semibold"><Users size={16} /> Who to write to at {company}</h3>
      <p className="mt-1 text-[13px] text-ink/75">Start at the top and stop when someone answers. Each search opens LinkedIn in your browser, signed in as you. Jobhunt reads nothing from LinkedIn and sends nothing.</p>
      <ol className="mt-4 space-y-2">
        {data.steps.map((s, i) => {
          const on = open === s.key;
          const wrote = data.contacts.filter((c) => c.kind === s.key).length;
          return (
            <li key={s.key} className="rounded-md bg-canvas">
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left" aria-expanded={on} aria-controls={`people-${s.key}`} onClick={() => { setOpen(on ? "" : s.key); setName(""); setCopied(false); }}>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lavender text-[12px] font-semibold leading-none">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold">{s.title}</span>
                  <span className="block text-[12px] text-muted">{s.why}</span>
                </span>
                {wrote > 0 && <span className="badge badge-mint shrink-0"><Check size={12} /> {wrote}</span>}
              </button>
              <div id={`people-${s.key}`} inert={!on} className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className="min-h-0 overflow-hidden">
                  <div className="space-y-3 px-4 pb-4">
                    <div className="flex flex-wrap gap-2">
                      {s.searches.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">{x.label} <ExternalLink size={13} /></a>)}
                    </div>
                    <label className="block text-[12px] font-semibold">Their name, once you&apos;ve picked someone
                      <input className="field mt-1 !h-10 font-normal" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Optional" />
                    </label>
                    <p className="select-text rounded-md bg-surface-soft px-3 py-2.5 text-[14px]">{note(s)}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button className="btn btn-primary btn-sm" onClick={() => copy(note(s))}>{copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy note</>}</button>
                      <button className="btn btn-quiet btn-sm" onClick={() => sent(s.key)}><Check size={13} /> I sent it</button>
                      <span className="text-[12px] text-muted">{note(s).length} characters</span>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {!hasPast && <p className="mt-3 text-[13px]">Add your schools and past employers in <Link href="/profile" className="font-semibold underline">Profile</Link> to find people you share them with.</p>}

      {data.contacts.length > 0 && (
        <div className="mt-5">
          <h4 className="text-[13px] font-semibold">Who you wrote to</h4>
          <ul className="mt-2 space-y-1.5">
            {data.contacts.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-md bg-canvas px-4 py-2 text-[14px]">
                <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{c.name || data.steps.find((s) => s.key === c.kind)?.title || "Someone"}</span> <span className="text-muted">{ago(c.sentAt)}</span></span>
                <button className="btn btn-quiet btn-sm" aria-pressed={!!c.doneAt} onClick={() => act(() => api("/api/people", { method: "POST", body: JSON.stringify({ id: c.id, done: !c.doneAt }) }))}>{c.doneAt ? <><Check size={13} /> Done</> : "They replied"}</button>
                <button className="btn btn-quiet btn-sm !px-2" aria-label={`Remove ${c.name || "this person"}`} onClick={() => act(() => api(`/api/people?id=${encodeURIComponent(c.id)}`, { method: "DELETE" }))}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
          {data.contacts.some((c) => !c.doneAt) && <p className="mt-2 text-[12px] text-ink/75">No answer after a week? Today reminds you once.</p>}
        </div>
      )}
      {error && <p className="mt-3 text-[13px] text-[#8a1f14]" role="alert">{error}</p>}
    </section>
  );
}

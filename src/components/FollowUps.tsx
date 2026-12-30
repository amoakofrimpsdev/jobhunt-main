"use client";

import { Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { ago, api } from "@/lib/client";
import type { DueContact } from "@/lib/types";

/** On Today: the people written to a week ago who have not answered. */
export function FollowUps({ onOpen, changed }: { onOpen: (jobId: string) => void; changed: unknown }) {
  const [due, setDue] = useState<DueContact[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Today works without this list, so a failure here leaves it out rather than showing an error.
  useEffect(() => { const t = setTimeout(() => void api<{ due: DueContact[] }>("/api/people").then((r) => setDue(r.due), () => undefined), 0); return () => clearTimeout(t); }, [changed]);
  if (!due.length) return null;

  async function done(c: DueContact) {
    try { await api("/api/people", { method: "POST", body: JSON.stringify({ id: c.id, done: true }) }); } catch (e) { setError(e instanceof Error ? e.message : String(e)); return; }
    setDue((d) => d.filter((x) => x.id !== c.id));
  }
  async function copy(c: DueContact) {
    const first = c.name.split(/\s+/)[0];
    try { await navigator.clipboard.writeText(`Hi${first ? ` ${first}` : ""}, following up on my note about ${c.title} at ${c.company}. No rush, and thank you either way.`); } catch { setError("The note could not be copied."); return; }
    setCopied(c.id);
  }
  return (
    <section className="mt-8 rounded-xl bg-lavender p-5 text-ink">
      <h2 className="text-[15px] font-semibold">No answer yet? Write once more.</h2>
      <ul className="mt-3 space-y-2">
        {due.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-md bg-canvas px-4 py-3">
            <button className="min-w-0 flex-1 basis-56 text-left" onClick={() => onOpen(c.jobId)}>
              <span className="block truncate text-[14px] font-semibold">{c.name || "Someone"} at {c.company}</span>
              <span className="block truncate text-[12px] text-muted">{c.title}, written {ago(c.sentAt)}</span>
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => copy(c)}><Copy size={13} /> {copied === c.id ? "Copied" : "Copy follow-up"}</button>
            <button className="btn btn-quiet btn-sm" onClick={() => done(c)}>Done</button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-[13px] text-[#8a1f14]" role="alert">{error}</p>}
    </section>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Kind } from "@/lib/threads";
import { remember } from "@/lib/mine";

const ABOUT: [Kind, string, string][] = [
  ["bug", "Something broke", "What happened, and what did you expect? A link to the job helps."],
  ["idea", "An idea", "What would you like it to do, and when would you use it?"],
  ["question", "A question", "What would you like to know?"],
  ["praise", "Kind words", "Go on, then."],
];

export function Composer() {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("bug");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/threads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...Object.fromEntries(new FormData(e.currentTarget)) }) });
      const d = (await res.json()) as { id?: string | null; error?: string };
      if (!res.ok || !d.id) throw new Error(d.error ?? "Your message was not sent. Please try again.");
      remember(d.id);
      router.push(`/feedback/${d.id}`);
    } catch (x) {
      setError(x instanceof Error && x.name !== "TypeError" ? x.message : "Could not reach the site. Your message is still here: try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} className="panel relative p-6 sm:p-8">
      <fieldset>
        <legend className="font-semibold text-ink">What is it about?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {ABOUT.map(([k, name]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`chip border-ink ${kind === k ? "bg-ink text-white" : "text-ink hover:bg-surface-card"}`}>{name}</button>)}
        </div>
      </fieldset>
      <label className="mt-6 block font-semibold text-ink" htmlFor="text">Your message</label>
      <textarea id="text" name="text" required minLength={3} maxLength={4000} rows={5} placeholder={ABOUT.find((a) => a[0] === kind)![2]} className="field mt-2 resize-y" />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block font-semibold text-ink">Name <span className="font-normal text-muted">(optional)</span><input name="name" maxLength={80} autoComplete="name" className="field mt-2 font-normal" /></label>
        <label className="block font-semibold text-ink">Email <span className="font-normal text-muted">(optional)</span><input name="email" type="email" maxLength={200} autoComplete="email" className="field mt-2 font-normal" /></label>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p role="alert" className="mt-5 animate-rise rounded-xl bg-[#ffe0dc] px-4 py-3 text-[15px] text-[#7a1a10]">{error}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button className="btn btn-ink" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
        <p className="max-w-[34ch] text-[14px]">You get a private page where the answer appears. Your email is only used to answer you.</p>
      </div>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { PublicThread } from "@/app/api/threads/[id]/route";
import { forget, remember } from "@/lib/mine";
import { Messages } from "./Messages";

const SAY = { open: "", planned: "Planned: this is on the list.", shipped: "Shipped: this is in the app now.", closed: "Closed. Write again to reopen it." };

export function Conversation({ start }: { start: PublicThread }) {
  const [data, setData] = useState(start);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [gone, setGone] = useState(false);
  const id = start.thread.id, url = `/api/threads/${id}`;

  const load = useCallback(async () => {
    const res = await fetch(url).catch(() => null);
    if (res?.status === 404) { forget(id); setGone(true); }
    if (res?.ok) { setData(await res.json()); remember(id); }
  }, [id, url]);

  useEffect(() => {
    remember(id);
    const look = () => { if (!document.hidden) void load(); };
    const timer = setInterval(look, 15_000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [id, load]);

  async function call(method: "POST" | "DELETE") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? JSON.stringify({ text }) : undefined });
      if (!res.ok) throw new Error(((await res.json()) as { error: string }).error);
      if (method === "DELETE") { forget(id); setGone(true); } else { setText(""); await load(); }
    } catch (x) {
      setError(x instanceof Error && x.name !== "TypeError" ? x.message : "Could not reach the site. Please try again.");
    }
    setBusy(false);
  }

  if (gone) return <div className="panel animate-rise p-8"><h1 className="display text-[40px]">This conversation is deleted.</h1><p className="mt-4">Nothing of it is kept.</p><Link href="/feedback" className="btn btn-ink mt-6">Start a new one</Link></div>;

  const waiting = data.thread.lastFrom === "user";
  return (
    <>
      <h1 className="display text-[clamp(40px,6vw,72px)]">{waiting ? "Got it. Thank you." : "You have an answer."}</h1>
      <p className="mt-4 max-w-[56ch]">{waiting ? "The answer will appear on this page. Keep the link: it is the only way back in, and anyone who has it can read this." : "Write back below if there is more to say."}</p>
      <button type="button" className="btn btn-line btn-sm mt-5" onClick={async () => { try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setError("Could not copy. The link is in your browser's address bar."); } }}>{copied ? "Copied" : "Copy the link"}</button>
      <div className="panel mt-8 p-5 sm:p-8">
        {SAY[data.thread.status] && <p className="mb-6 rounded-xl bg-[#f8e9c2] px-4 py-3 text-[15px] font-medium text-ink">{SAY[data.thread.status]}</p>}
        <Messages list={data.messages} me="user" them="Jobhunt" />
        <form className="mt-8 border-t border-hairline pt-6" onSubmit={(e) => { e.preventDefault(); void call("POST"); }}>
          <label htmlFor="more" className="font-semibold text-ink">{waiting ? "Add something" : "Your reply"}</label>
          <textarea id="more" required maxLength={4000} rows={3} value={text} onChange={(e) => setText(e.target.value)} className="field mt-2 resize-y" />
          {error && <p role="alert" className="mt-4 animate-rise rounded-xl bg-[#ffe0dc] px-4 py-3 text-[15px] text-[#7a1a10]">{error}</p>}
          <button className="btn btn-ink btn-sm mt-4" disabled={busy || !text.trim()}>{busy ? "Sending…" : "Send"}</button>
        </form>
      </div>
      <div className="mt-6 text-[15px]">
        {asking
          ? <p className="flex animate-rise flex-wrap items-center gap-3">Delete it for both of us? This can&apos;t be undone. <button className="btn btn-ink btn-sm" disabled={busy} onClick={() => call("DELETE")}>Delete it</button><button className="btn btn-line btn-sm" onClick={() => setAsking(false)}>Keep it</button></p>
          : <button className="link min-h-11" onClick={() => setAsking(true)}>Delete this conversation</button>}
      </div>
    </>
  );
}

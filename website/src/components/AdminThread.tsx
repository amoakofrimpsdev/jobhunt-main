"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Message, Status, Thread } from "@/lib/threads";
import { Messages } from "./Messages";

const KIND = { idea: "An idea", bug: "Something broke", question: "A question", praise: "Kind words" };
const STATUS: [Status, string][] = [["open", "Open"], ["planned", "Planned"], ["shipped", "Shipped"], ["closed", "Closed"]];

export function AdminThread({ thread: t, messages, next }: { thread: Thread; messages: Message[]; next: string | null }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);

  async function call(method: "POST" | "DELETE", body?: object) {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/admin/threads/${t.id}`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) { setError(res ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "That did not work. Try again." : "Could not reach the site. Your text is still here."); return false; }
    if (method === "DELETE") router.push("/admin/inbox");
    router.refresh();
    return true;
  }
  const send = async () => { if (text.trim() && !busy && (await call("POST", { text }))) setText(""); };
  // The site sends no email itself: this opens the owner's own mail app, with the last answer and the way back.
  const mail = () => {
    const last = [...messages].reverse().find((m) => m.from === "admin")?.text ?? "";
    location.href = `mailto:${encodeURIComponent(t.email).replace("%40", "@")}?subject=${encodeURIComponent("Your message about Jobhunt")}&body=${encodeURIComponent(`${last}\n\nThe whole conversation, and a place to answer: ${location.origin}/feedback/${t.id}`)}`;
  };

  return (
    <main className="wrap grid gap-x-14 gap-y-10 pb-24 pt-10 lg:grid-cols-[1fr_280px]">
      <div>
        <Link href="/admin/inbox" className="link text-[15px]">All messages</Link>
        <h1 className="display mt-4 text-[clamp(34px,4vw,48px)]">{KIND[t.kind]}{t.name && `, from ${t.name}`}</h1>
        <div className="mt-8"><Messages list={messages} me="admin" them={t.name || "Them"} /></div>
        <form className="mt-8" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <label htmlFor="answer" className="font-semibold text-ink">Your answer</label>
          <textarea id="answer" rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }} className="field mt-2 resize-y" />
          {error && <p role="alert" className="mt-4 animate-rise rounded-xl bg-[#ffe0dc] px-4 py-3 text-[15px] text-[#7a1a10]">{error}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-4"><button className="btn btn-ink btn-sm" disabled={busy || !text.trim()}>{busy ? "Sending…" : "Send answer"}</button><span className="text-[14px] text-muted">or ⌘ Enter. They see it on their private page.</span></div>
        </form>
      </div>
      <aside className="space-y-8 lg:pt-16">
        <fieldset>
          <legend className="font-semibold text-ink">Status</legend>
          <p className="mt-1 text-[14px] text-muted">They can see this too.</p>
          <div className="mt-3 flex flex-wrap gap-2">{STATUS.map(([s, name]) => <button key={s} type="button" disabled={busy} aria-pressed={t.status === s} onClick={() => call("POST", { status: s })} className={`chip ${t.status === s ? "border-ink bg-ink text-white" : "border-hairline text-ink hover:bg-surface-card"}`}>{name}</button>)}</div>
        </fieldset>
        <div>
          <p className="font-semibold text-ink">Email</p>
          {t.email ? <><p className="mt-1 break-all text-[15px]">{t.email}</p><button type="button" className="btn btn-line btn-sm mt-3" onClick={mail}>Email them the answer</button></> : <p className="mt-1 text-[15px] text-muted">None given. They will see your answer when they come back to their page.</p>}
        </div>
        {next && <Link href={`/admin/inbox/${next}`} className="btn btn-line btn-sm">Next one waiting</Link>}
        <div className="border-t border-hairline pt-5 text-[15px]">
          {asking ? <div className="animate-rise"><p>Delete it for both of you? This can&apos;t be undone.</p><div className="mt-3 flex gap-2"><button className="btn btn-ink btn-sm" disabled={busy} onClick={() => call("DELETE")}>Delete it</button><button className="btn btn-line btn-sm" onClick={() => setAsking(false)}>Keep it</button></div></div>
            : <button className="link min-h-11" onClick={() => setAsking(true)}>Delete conversation</button>}
        </div>
      </aside>
    </main>
  );
}

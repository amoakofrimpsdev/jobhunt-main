import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { Refresh } from "@/components/Refresh";
import { requireAdmin } from "@/lib/auth";
import { KINDS, listThreads, STATUSES, waiting, type Thread } from "@/lib/threads";

export const metadata: Metadata = { title: "Messages", robots: { index: false, follow: false } };

const ago = (at: number, now: number) => { const m = Math.round((now - at) / 6e4); return m < 1 ? "now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };
const SHOW: Record<string, [string, (t: Thread) => boolean]> = { waiting: ["Waiting for you", waiting], planned: ["Planned", (t) => t.status === "planned"], shipped: ["Shipped", (t) => t.status === "shipped"], all: ["Everything", () => true] };

export default async function Inbox({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAdmin();
  const asked = (await searchParams).show ?? "";
  const show = Object.hasOwn(SHOW, asked) ? asked : "waiting";
  const all = await listThreads();
  const list = all.filter(SHOW[show][1]);
  // eslint-disable-next-line react-hooks/purity -- a server page, rendered once per request
  const now = Date.now();
  return (
    <>
      <Refresh />
      <AdminNav on="inbox" waiting={all.filter(waiting).length} />
      <main className="wrap pb-24 pt-10">
        <h1 className="display text-[clamp(40px,5vw,60px)]">Messages</h1>
        <div className="mt-6 flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {Object.entries(SHOW).map(([k, [name, f]]) => <Link key={k} href={`/admin/inbox?show=${k}`} aria-current={k === show ? "true" : undefined} className={`chip gap-2 ${k === show ? "border-ink bg-ink text-white" : "border-hairline text-ink hover:bg-surface-card"}`}>{name}<span className="tabular-nums opacity-70">{all.filter(f).length}</span></Link>)}
        </div>
        {!list.length ? <p className="mt-10 max-w-[50ch]">{show === "waiting" ? "Nobody is waiting for an answer." : "Nothing here yet."}</p> : (
          <ul className="mt-6 border-t border-hairline">
            {list.map((t) => (
              <li key={t.id} className="border-b border-hairline"><Link href={`/admin/inbox/${t.id}`} className="grid gap-x-6 gap-y-1 py-4 hover:bg-surface-soft sm:grid-cols-[200px_1fr_auto] sm:items-center sm:px-3">
                <span className="flex items-center gap-2.5 font-semibold text-ink"><i aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${waiting(t) ? "bg-pink" : "bg-transparent"}`} /><span className="truncate">{t.name || t.email || "Someone"}</span></span>
                <span className="min-w-0 truncate"><span className="font-medium text-ink">{KINDS[t.kind]}. </span>{t.lastFrom === "admin" && "You: "}{t.preview}</span>
                <span className="text-[14px] text-muted">{t.status !== "open" && `${STATUSES[t.status]}, `}{ago(t.updated, now)}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

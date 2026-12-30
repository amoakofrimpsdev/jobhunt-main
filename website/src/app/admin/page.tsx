import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { Bars } from "@/components/Bars";
import { Mark } from "@/components/Chrome";
import { SignIn } from "@/components/SignIn";
import { adminReady, isAdmin } from "@/lib/auth";
import { githubCounts } from "@/lib/releases";
import { report } from "@/lib/stats";
import { storeReady } from "@/lib/store";
import { KINDS, listThreads, waiting } from "@/lib/threads";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

const n = (x: number) => x.toLocaleString("en-US");
const share = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(a && a / b < 0.1 ? 1 : 0)}%` : "–");
const RANGES = [7, 30, 90];

function Table({ title, rows, empty, name = (x) => x }: { title: string; rows: [string, number][]; empty: string; name?: (x: string) => string }) {
  const top = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="font-semibold text-ink">{title}</h2>
      {!rows.length ? <p className="mt-3 text-[15px] text-muted">{empty}</p> : (
        <table className="mt-3 w-full text-[15px]"><tbody>
          {rows.slice(0, 8).map(([k, v]) => (
            <tr key={k}><th scope="row" className="relative w-full max-w-0 py-1 text-left font-normal text-ink"><span className="absolute inset-y-1 left-0 rounded-r-[4px] bg-[#d3ece4]" style={{ width: `${(100 * v) / top}%` }} /><span className="relative block truncate px-2.5 py-1">{name(k)}</span></th><td className="pl-4 text-right tabular-nums">{n(v)}</td></tr>
          ))}
        </tbody></table>
      )}
    </section>
  );
}

export default async function Admin({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  if (!(await isAdmin())) {
    const todo = [!adminReady() && "Add ADMIN_PASSWORD (12 characters or more) to the project's environment variables.", !storeReady() && "Connect an Upstash Redis store in the project's Storage tab."].filter(Boolean) as string[];
    return (
      <main className="mx-auto min-h-[100svh] max-w-[820px] px-5 pt-[16vh]">
        <Mark size={44} />
        <h1 className="display mt-6 text-[clamp(44px,7vw,76px)]">Admin</h1>
        {todo.length ? <div className="mt-6 rounded-2xl bg-[#f8e9c2] p-6 text-ink"><p className="font-semibold">Not set up yet. In Vercel:</p><ol className="mt-2 list-decimal space-y-1 pl-5">{todo.map((t) => <li key={t}>{t}</li>)}<li>Redeploy.</li></ol></div> : <SignIn />}
      </main>
    );
  }

  const asked = Number((await searchParams).days);
  const days = RANGES.includes(asked) ? asked : 30;
  const [r, threads, github] = await Promise.all([report(days), listThreads(), githubCounts()]);
  const open = threads.filter(waiting);
  const answered = threads.filter((t) => t.firstReply);
  const hours = answered.map((t) => (t.firstReply - t.created) / 36e5).sort((a, b) => a - b);
  const median = hours.length ? hours[Math.floor(hours.length / 2)] : null;
  const sets = r.groups.download.filter(([k]) => k !== "extension").reduce((s, [, v]) => s + v, 0);
  const country = new Intl.DisplayNames(["en"], { type: "region" });
  const tiles: [string, string, string][] = [
    ["Visitors", n(r.visitors), "Counted once a day each"],
    ["App downloads", n(sets), "Mac and Windows, from this site"],
    ["Visitors who download", share(sets, r.visitors), "Downloads over visitors"],
    ["Waiting for you", n(open.length), median === null ? "No answers sent yet" : `First answer takes ${median < 1 ? "under an hour" : `${Math.round(median)} h`}, typically`],
  ];
  const funnel: [string, number][] = [["Page views, home", r.totals["page:/"] ?? 0], ["Tried their own posting", r.totals.reader ?? 0], ["Reached the downloads", r.totals.download_seen ?? 0], ["Downloaded the app", sets], ["Downloaded the extension", r.totals["download:extension"] ?? 0]];

  return (
    <>
      <AdminNav on="stats" waiting={open.length} />
      <main className="wrap pb-24 pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="display text-[clamp(40px,5vw,60px)]">Numbers</h1>
          <div className="flex gap-1.5" role="group" aria-label="Period">{RANGES.map((d) => <Link key={d} href={`/admin?days=${d}`} aria-current={d === days ? "true" : undefined} className={`chip ${d === days ? "border-ink bg-ink text-white" : "border-hairline text-ink hover:bg-surface-card"}`}>{d} days</Link>)}</div>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-8 border-y border-hairline py-8 lg:grid-cols-4">
          {tiles.map(([name, value, note]) => <div key={name}><dt className="text-[15px] font-medium text-ink">{name}</dt><dd><span className="display mt-1 block text-[clamp(38px,4.6vw,58px)]">{value}</span><span className="mt-2 block text-[14px] text-muted">{note}</span></dd></div>)}
        </dl>

        {!r.visitors && <p className="mt-6 rounded-2xl bg-[#f8e9c2] p-5 text-ink">No visits in this period yet. Your own visits are never counted while you are signed in: open the site in a private window to see a number move.</p>}

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <Bars title="Visitors a day" unit={["visitor", "visitors"]} days={r.days.map((d) => ({ date: d.date, n: d.visitors }))} />
          <Bars title="Downloads a day" unit={["download", "downloads"]} days={r.days.map((d) => ({ date: d.date, n: d.downloads }))} />
          <Table title="From visit to download" rows={funnel} empty="" />
          <Table title="Where they come from" rows={r.groups.from} empty="No links from other sites yet." />
          <Table title="Countries" rows={r.groups.country} empty="Filled in once the site is live." name={(c) => country.of(c) ?? c} />
          <Table title="What they use" rows={r.groups.device} empty="Nothing yet." />
          <Table title="What people write about" rows={Object.entries(KINDS).map(([k, name]) => [name, threads.filter((t) => t.kind === k).length] as [string, number]).filter((x) => x[1]).sort((a, b) => b[1] - a[1])} empty="No messages yet." />
          <Table title="All downloads GitHub has served" rows={github.map((g) => [`${g.release}: ${g.name}`, g.count])} empty="GitHub did not answer. Try again in a few minutes." />
        </div>

        <details className="panel mt-5 px-6">
          <summary className="flex min-h-14 cursor-pointer items-center font-semibold text-ink">Every day as a table</summary>
          <table className="mb-5 w-full text-[15px] tabular-nums"><thead><tr className="text-left text-ink"><th className="py-2 font-semibold">Day (UTC)</th><th className="text-right font-semibold">Visitors</th><th className="text-right font-semibold">Views</th><th className="text-right font-semibold">Downloads</th></tr></thead>
            <tbody>{[...r.days].reverse().map((d) => <tr key={d.date} className="border-t border-hairline"><td className="py-2">{d.date}</td><td className="text-right">{n(d.visitors)}</td><td className="text-right">{n(d.views)}</td><td className="text-right">{n(d.downloads)}</td></tr>)}</tbody></table>
        </details>
        <p className="mt-6 max-w-[80ch] text-[14px] text-muted">These are this website&apos;s numbers. The app promises people it reports nothing, so how it is used after the download is not here. Visitors with Do Not Track or Global Privacy Control, and known bots, are left out.</p>
      </main>
    </>
  );
}

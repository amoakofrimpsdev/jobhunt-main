"use client";

import { useState } from "react";

const date = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** One measure per day, as bars from zero. Point at a day, or step through with the arrow keys, for its number. */
export function Bars({ title, days, unit }: { title: string; days: { date: string; n: number }[]; unit: [string, string] }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(4, ...days.map((d) => d.n));
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10_000, 50_000].find((s) => top / s <= 4) ?? Math.ceil(top / 4);
  const max = Math.ceil(top / step) * step;
  const d = at === null ? null : days[at];
  const total = days.reduce((n, x) => n + x.n, 0);
  return (
    <figure className="panel p-5 sm:p-6">
      <figcaption className="flex items-baseline justify-between gap-4"><span className="font-semibold text-ink">{title}</span><span className="text-[14px] tabular-nums" aria-live="polite">{d ? `${date(d.date)}: ${d.n.toLocaleString("en-US")} ${unit[d.n === 1 ? 0 : 1]}` : `${total.toLocaleString("en-US")} in all`}</span></figcaption>
      <div className="mt-5 flex gap-3">
        <div className="relative h-[180px] w-8 shrink-0 text-right text-[12px] tabular-nums text-muted" aria-hidden="true">{Array.from({ length: max / step + 1 }, (_, i) => <span key={i} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(100 * i * step) / max}%` }}>{(i * step).toLocaleString("en-US")}</span>)}</div>
        <div className="relative h-[180px] min-w-0 flex-1" tabIndex={0} role="img" aria-label={`${title}: ${total} over ${days.length} days. The table below has each day.`}
          onMouseLeave={() => setAt(null)} onBlur={() => setAt(null)}
          onKeyDown={(e) => { const m = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (m) { e.preventDefault(); setAt((x) => Math.min(days.length - 1, Math.max(0, (x ?? (m > 0 ? -1 : days.length)) + m))); } }}>
          {Array.from({ length: max / step + 1 }, (_, i) => <i key={i} className={`absolute inset-x-0 h-px ${i ? "bg-hairline" : "bg-[#b9b199]"}`} style={{ bottom: `${(100 * i * step) / max}%` }} />)}
          <div className="absolute inset-0 flex">
            {days.map((x, i) => <div key={x.date} className="flex h-full min-w-0 flex-1 items-end justify-center px-px" onMouseEnter={() => setAt(i)}><div className={`w-full max-w-6 rounded-t-[4px] transition-[height,background-color] duration-300 ${at === i ? "bg-ink" : "bg-[#2c7a72]"}`} style={{ height: `${(100 * x.n) / max}%` }} /></div>)}
          </div>
        </div>
      </div>
      <div className="ml-11 mt-2 flex justify-between text-[12px] text-muted"><span>{date(days[0].date)}</span><span>{date(days[days.length - 1].date)}</span></div>
    </figure>
  );
}

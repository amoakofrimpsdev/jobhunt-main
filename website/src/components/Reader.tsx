"use client";

import { useRef, useState } from "react";
import { locate, read, SAMPLES } from "@/lib/reading";
import { track } from "./Track";

const LOOK = { no: ["#ffb3a7", "✕"], ask: ["#f3d58a", "?"], yes: ["#a4d4c5", "✓"], clear: ["#a4d4c5", "✓"] } as const;

/** The app's own reader, on whatever is typed here. It runs in this browser: the text goes nowhere. */
export function Reader() {
  const [text, setText] = useState(SAMPLES[0].text);
  const back = useRef<HTMLDivElement>(null);
  const own = useRef(false);
  const sample = SAMPLES.find((s) => s.text === text);
  const r = read(text);
  const hit = locate(text, r.quote);
  const [color, sign] = LOOK[r.verdict];
  const type = "whitespace-pre-wrap break-words p-6 text-[16px] leading-[1.65] sm:p-8";

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Example postings">
        {SAMPLES.map((s) => (
          <button key={s.name} type="button" aria-pressed={sample === s} onClick={() => setText(s.text)} className={`chip ${sample === s ? "bg-white text-ink" : "text-white hover:bg-white/10"}`}>{s.name}</button>
        ))}
        <button type="button" aria-pressed={!sample} onClick={() => { setText(""); document.getElementById("posting")?.focus(); }} className={`chip ${sample ? "text-white hover:bg-white/10" : "bg-white text-ink"}`}>Paste your own</button>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="relative h-[430px] overflow-hidden rounded-[20px] bg-paper text-ink focus-within:ring-4 focus-within:ring-pink">
          {/* The marked copy lies under a see-through text box, so the words can be edited and highlighted at once. */}
          <div ref={back} aria-hidden="true" className={`absolute inset-0 overflow-hidden text-transparent ${type}`}>
            {hit ? <>{text.slice(0, hit[0])}<mark key={r.quote} className="animate-rise rounded-[4px] text-transparent" style={{ background: color, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{text.slice(...hit)}</mark>{text.slice(hit[1])}</> : text}{"\n"}
          </div>
          <label htmlFor="posting" className="sr-only">A job posting</label>
          <textarea id="posting" value={text} maxLength={30_000} spellCheck={false} placeholder="Paste a job posting here…"
            onChange={(e) => { setText(e.target.value); if (!own.current) { own.current = true; track("reader"); } }}
            onScroll={(e) => { if (back.current) back.current.scrollTop = e.currentTarget.scrollTop; }}
            className={`absolute inset-0 size-full resize-none overflow-y-auto bg-transparent outline-none [scrollbar-width:none] placeholder:text-muted ${type}`} />
        </div>
        <div aria-live="polite" className="flex min-h-[250px] flex-col rounded-[20px] p-7 text-ink transition-colors duration-300 sm:p-9" style={{ background: text.trim() ? color : "#ebe6d6" }}>
          {text.trim() ? (
            <div key={r.title} className="animate-rise">
              <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-ink text-[19px] font-bold text-white">{sign}</span>
              <p className="display mt-6 text-[clamp(34px,4vw,48px)]">{r.title}</p>
              <p className="mt-4">{r.why}</p>
            </div>
          ) : <p className="my-auto text-body">The answer shows up here as soon as there is something to read.</p>}
          <p className="mt-auto pt-7 text-[14px]">This is the code the app runs, in your browser. What you paste is not sent anywhere.</p>
        </div>
      </div>
    </div>
  );
}

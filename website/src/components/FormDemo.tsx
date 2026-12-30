"use client";

import { useEffect, useRef, useState } from "react";
import { QUESTIONS } from "@/lib/questions";

/** An application form filling itself in, and leaving the trick questions alone. */
export function FormDemo() {
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(QUESTIONS.length);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const seen = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return;
      seen.disconnect();
      setN(0);
      timer = setInterval(() => setN((x) => { if (x + 1 >= QUESTIONS.length) clearInterval(timer); return x + 1; }), 520);
    }, { threshold: 0.45 });
    seen.observe(box.current!);
    return () => { seen.disconnect(); clearInterval(timer); };
  }, [run]);

  return (
    <div ref={box} className="panel p-6 text-ink sm:p-8">
      <dl className="space-y-4">
        {QUESTIONS.map((q, i) => (
          <div key={q.ask}>
            <dt className="text-[15px] font-medium">{q.ask}</dt>
            <dd className={`mt-1.5 flex min-h-12 items-center rounded-xl border px-4 text-[16px] transition-colors duration-300 ${i >= n ? "border-[#cfc8b4]" : q.fill ? "border-teal bg-[#e3f2ed]" : "border-dashed border-[#a86b00] bg-[#fdf3d9]"}`}>
              {i < n && <span className="animate-rise">{q.fill ?? <><strong className="font-semibold">Left for you.</strong> {q.why}</>}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <span className="btn border border-hairline bg-surface-card text-muted">Submit application</span>
        <span className="text-[15px] text-body">You press this. Jobhunt never does.</span>
        <button type="button" onClick={() => setRun((r) => r + 1)} className="link ml-auto min-h-11 text-[15px]">Play again</button>
      </div>
    </div>
  );
}

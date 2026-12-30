"use client";

import { useEffect, useState } from "react";
import type { Message } from "@/lib/threads";

/** Times are the reader's own, so they are filled in after the page has loaded. */
function When({ at }: { at: number }) {
  const [text, setText] = useState("");
  useEffect(() => { const t = setTimeout(() => setText(new Date(at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })), 0); return () => clearTimeout(t); }, [at]);
  return <time dateTime={new Date(at).toISOString()} className="text-[13px] text-muted">{text || "\u00a0"}</time>;
}

export function Messages({ list, me, them }: { list: Message[]; me: Message["from"]; them: string }) {
  return (
    <ol className="space-y-5" aria-live="polite">
      {list.map((m) => (
        <li key={`${m.at}${m.from}`} className={`flex animate-rise flex-col ${m.from === me ? "items-end" : "items-start"}`}>
          <p className={`max-w-[min(100%,58ch)] whitespace-pre-wrap break-words rounded-[20px] px-5 py-3.5 text-[16px] ${m.from === me ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-[#d3ece4] text-ink"}`}>{m.text}</p>
          <p className="mt-1.5 flex gap-2 text-[13px] text-muted"><span>{m.from === me ? "You" : them}</span><When at={m.at} /></p>
        </li>
      ))}
    </ol>
  );
}

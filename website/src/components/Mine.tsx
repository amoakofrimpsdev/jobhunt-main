"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicThread } from "@/app/api/threads/[id]/route";
import { forget, mine } from "@/lib/mine";

export function Mine() {
  const [list, setList] = useState<(PublicThread["thread"] & { fresh: boolean })[]>([]);
  useEffect(() => {
    let off = false;
    void Promise.all(mine().slice(0, 8).map(async (m) => {
      const res = await fetch(`/api/threads/${m.id}`).catch(() => null);
      if (res?.status === 404) forget(m.id);
      if (!res?.ok) return [];
      const { thread } = (await res.json()) as PublicThread;
      return [{ ...thread, fresh: thread.lastFrom === "admin" && thread.updated > m.seen }];
    })).then((r) => { if (!off) setList(r.flat()); });
    return () => { off = true; };
  }, []);
  if (!list.length) return null;
  return (
    <section className="mt-10 animate-rise">
      <h2 className="font-semibold text-ink">Your conversations</h2>
      <ul className="mt-3 border-t border-ink/25">
        {list.map((t) => (
          <li key={t.id} className="border-b border-ink/25"><Link href={`/feedback/${t.id}`} className="flex min-h-14 items-center gap-3 py-3 text-ink hover:underline">
            <span className="min-w-0 flex-1 truncate">{t.preview}</span>
            {t.fresh && <span className="shrink-0 rounded-full bg-ink px-3 py-1 text-[13px] font-semibold text-white">New answer</span>}
          </Link></li>
        ))}
      </ul>
    </section>
  );
}

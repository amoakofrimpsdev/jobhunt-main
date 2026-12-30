"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function track(event: string, extra: object = {}) {
  void fetch("/api/event", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, ...extra }) }).catch(() => {});
}

let first = true;

/** One count per page view, and one the first time the downloads come into view. No cookie, nothing kept here. */
export function Track() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith("/admin") || path.startsWith("/feedback/")) return;
    track("view", { path, ref: first ? document.referrer : "" });
    first = false;
    const el = document.getElementById("download");
    if (!el) return;
    const seen = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { seen.disconnect(); track("download_seen"); } }, { threshold: 0.2 });
    seen.observe(el);
    return () => seen.disconnect();
  }, [path]);
  return null;
}

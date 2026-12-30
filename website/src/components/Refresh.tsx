"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-reads the page every twenty seconds while someone is looking at it. */
export function Refresh() {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) router.refresh(); }, 20_000); return () => clearInterval(t); }, [router]);
  return null;
}

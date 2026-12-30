import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminNav } from "@/components/AdminNav";
import { AdminThread } from "@/components/AdminThread";
import { Refresh } from "@/components/Refresh";
import { requireAdmin } from "@/lib/auth";
import { getThread, listThreads, waiting } from "@/lib/threads";

export const metadata: Metadata = { title: "Message", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const [found, all] = await Promise.all([getThread((await params).id), listThreads()]);
  if (!found) notFound();
  return <><Refresh /><AdminNav on="inbox" waiting={all.filter(waiting).length} /><AdminThread {...found} next={all.find((t) => waiting(t) && t.id !== found.thread.id)?.id ?? null} /></>;
}

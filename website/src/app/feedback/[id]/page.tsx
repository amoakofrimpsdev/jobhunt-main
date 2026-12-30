import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer, Header } from "@/components/Chrome";
import { Conversation } from "@/components/Conversation";
import { storeReady } from "@/lib/store";
import { getThread } from "@/lib/threads";

export const metadata: Metadata = { title: "Your conversation", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const found = storeReady() ? await getThread((await params).id) : null;
  if (!found) notFound();
  const { id, kind, status, updated, lastFrom, preview } = found.thread;
  return (
    <>
      <Header />
      <main className="mx-auto min-h-[100svh] w-full max-w-[820px] px-5 pb-24 pt-[clamp(120px,16vh,170px)]"><Conversation start={{ thread: { id, kind, status, updated, lastFrom, preview }, messages: found.messages }} /></main>
      <Footer />
    </>
  );
}

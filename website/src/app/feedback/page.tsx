import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";
import { Composer } from "@/components/Composer";
import { Mine } from "@/components/Mine";

export const metadata: Metadata = { title: "Feedback", description: "Tell the people who build Jobhunt what it got wrong, or what it should do next. No account needed." };

export default function Feedback() {
  return (
    <>
      <Header />
      <main className="min-h-[100svh] bg-peach pb-24 pt-[clamp(120px,16vh,180px)] text-ink">
        <div className="wrap grid items-start gap-x-20 gap-y-10 lg:grid-cols-2">
          <div>
            <h1 className="display text-[clamp(46px,7vw,96px)]">Tell us what it got wrong.</h1>
            <p className="mt-6 max-w-[46ch]">Or what it got right, or what is missing. A person reads every message and answers on a private page only you have the link to.</p>
            <Mine />
          </div>
          <Composer />
        </div>
      </main>
      <Footer />
    </>
  );
}

import Link from "next/link";
import { Footer, Header } from "@/components/Chrome";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="wrap min-h-[80svh] pt-[24vh]"><h1 className="display text-[clamp(46px,8vw,110px)]">This one has closed.</h1><p className="mt-5 max-w-[50ch]">There is no page here. If it was a conversation, it was deleted or the link is missing a piece.</p><Link href="/" className="btn btn-ink mt-8">Back to the start</Link></main>
      <Footer />
    </>
  );
}

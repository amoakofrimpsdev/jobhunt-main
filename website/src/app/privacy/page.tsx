import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";

export const metadata: Metadata = { title: "What this site counts", description: "What Jobhunt's website counts and keeps. The app itself counts nothing." };

const PARTS: [string, string[]][] = [
  ["The app", ["It sends us nothing. There is no account, no analytics and no crash report. This page is only about the website."]],
  ["When you visit this site", [
    "We add one to a set of daily totals: page views, which site linked here, country, and whether it was a phone or a computer. We also count downloads, and how many people try the posting reader. What you paste into the reader stays in your browser.",
    "To avoid counting you twice in a day, your address is mixed with the date and a secret and turned into a code that feeds a counter. The counter can say how many visitors there were, not who. The code changes every day, and we don't keep your address.",
    "There are no cookies for visitors and no advertising or analytics companies. If your browser sends Do Not Track or Global Privacy Control, you are not counted at all.",
  ]],
  ["When you write to us", [
    "We keep your message, our answers, and your name and email if you gave them, until one of us deletes the conversation. You can delete it yourself from its page, and then it is gone.",
    "Your browser remembers which conversations are yours so you can find them again.",
    "To stop floods of spam, the same kind of daily code counts how many messages came from one address. That count is thrown away within the hour.",
  ]],
  ["Who else is involved", ["The site runs on Vercel, messages and totals are stored with Upstash, and the downloads come from GitHub. Each of them sees the technical details any web request carries, such as your address, and handles them under its own privacy policy."]],
];

export default function Privacy() {
  return (
    <>
      <Header />
      <main className="wrap pb-28 pt-[clamp(120px,16vh,180px)]">
        <h1 className="display max-w-[14ch] text-[clamp(46px,8vw,110px)]">What this site counts.</h1>
        <div className="mt-14 max-w-[1000px]">
          {PARTS.map(([name, text]) => (
            <section key={name} className="grid gap-x-12 gap-y-3 border-t border-hairline py-9 md:grid-cols-[1fr_2fr]">
              <h2 className="text-[20px] font-semibold text-ink">{name}</h2>
              <div className="max-w-[64ch] space-y-4">{text.map((t) => <p key={t}>{t}</p>)}</div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}

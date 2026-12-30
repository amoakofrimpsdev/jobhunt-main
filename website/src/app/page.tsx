import Link from "next/link";
import { Footer, Header } from "@/components/Chrome";
import { Composer } from "@/components/Composer";
import { Field } from "@/components/Field";
import { FormDemo } from "@/components/FormDemo";
import { GetIt } from "@/components/GetIt";
import { Reader } from "@/components/Reader";
import { downloads, REPO, type File, type Platform } from "@/lib/releases";

export const revalidate = 600;

const NEVER: [string, string][] = [
  ["No account.", "There is nothing to sign up for, so there is nothing to cancel."],
  ["No server.", "Your resume, answers and history sit in one file on your computer. The people behind Jobhunt cannot see them."],
  ["No tracking.", "The app does not report what you do. Not even anonymously."],
  ["No invented experience.", "If AI adds a skill or an employer your resume doesn't have, Jobhunt points it out."],
];

const ALSO: [string, string][] = [
  ["Picks the resume", "Keep several. Each job shows which one fits best."],
  ["Finds the people", "One click opens a LinkedIn search for recruiters or your connections at the company."],
  ["Keeps the record", "Saved, applied, interviewing, offer. The extension marks a job applied when the site confirms it."],
  ["Watches for you", "Save any search as an alert and get a notification on your Mac."],
  ["Writes if you ask", "Cover letters and tailored resumes with a model on your computer, your own API key, or Claude Desktop."],
  ["Comes to your phone", "Scan a code and use it from the couch, over your own Wi-Fi."],
  ["Knows the UK too", "Skilled Worker sponsor licences, NHS Jobs, and UK wording for the right to work."],
  ["Backs itself up", "Every day, for the last seven days, with one button to go back."],
];

const FAQ: [string, React.ReactNode][] = [
  ["Is it really free?", <>Yes. It is open source under the MIT license, there is no paid tier, and it costs almost nothing to run because it runs on your computer. The only thing you could pay for is an AI provider, if you choose to connect one.</>],
  ["Why does my computer warn me when I open it?", <>Having Apple and Microsoft recognize an app costs its developer money every year, and Jobhunt has not paid for it. The warning means &ldquo;we don&apos;t know this developer&rdquo;, not &ldquo;we found something&rdquo;. Only open it if you are comfortable with that: you can <a className="link" href={REPO}>read the code</a> or build the app from it yourself.</>],
  ["Does anything leave my computer?", <>The app fetches public job boards, with nothing about you in the request. Two optional things send more, and only if you switch them on: an AI provider gets the resume and job you ask it to write about, and Reed (a UK job site) gets the job titles you search for.</>],
  ["Will it apply for me?", <>No. It fills the form and stops. You read it, then you press Submit. Bots that send hundreds of applications tend to send the wrong answers too, and a wrong visa answer can end an application on its own.</>],
  ["How long until I see jobs?", <>Most employers&apos; boards are read in about ten minutes the first time. The slower ones keep arriving in the background for a few hours. After that it only fetches what is new.</>],
  ["Is it only for people who need a visa?", <>No. Say you don&apos;t need one and those rules switch off. The ten a day, the scoring and the form filling work the same for everyone.</>],
  ["Can it be wrong?", <>Yes. It reads postings with rules, and employers find new ways to phrase things. It shows you the sentence behind every decision so you can check. If you catch a mistake, <Link className="link" href="/feedback">send it in</Link>: that is how the rules get better.</>],
];

const NAMES: Record<Platform, { name: string; needs: string; cta: string }> = {
  mac: { name: "Mac", needs: "Apple silicon (M1 or later)", cta: "Download for Mac" },
  windows: { name: "Windows", needs: "Windows 10 or 11, 64-bit", cta: "Download for Windows" },
  extension: { name: "Chrome extension", needs: "Fills the forms. Works with the app.", cta: "Download the extension" },
};

function Get({ p, file }: { p: Platform; file?: File }) {
  const n = NAMES[p];
  return (
    <div className="flex flex-col border-t-2 border-ink pt-6">
      <h3 className="display text-[34px]">{n.name}</h3>
      <p className="mt-2">{n.needs}</p>
      <a href={`/download/${p}`} rel="nofollow" className="btn btn-ink mt-6 self-start">{n.cta}</a>
      {file && (
        <div className="mt-4 text-[14px]">
          Version {file.version}, {file.size > 1e6 ? `${Math.round(file.size / 1e6)} MB` : `${Math.round(file.size / 1e3)} KB`}, {new Date(file.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}
          {file.sha256 && <details className="mt-1"><summary className="link inline-flex min-h-8 cursor-pointer items-center font-medium">Checksum</summary><code className="mt-1 block break-all text-[13px]">SHA-256 {file.sha256}</code></details>}
        </div>
      )}
    </div>
  );
}

export default async function Home() {
  const files = await downloads();
  return (
    <>
      <Header />
      <main>
        <Field>
          <h1 className="display text-[clamp(46px,8.6vw,124px)]">A million open jobs.<br />Ten worth your time.</h1>
          <div className="mt-7 flex flex-col gap-x-16 gap-y-6 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-[46ch] text-[clamp(17px,1.5vw,20px)]">Jobhunt reads employers&apos; own job boards, throws out the ones you can&apos;t get, and hands you ten a day. It is a free app, and everything about you stays on your computer.</p>
            <div className="flex flex-wrap gap-3">
              <GetIt version={{ mac: files.mac?.version, windows: files.windows?.version }} />
              <a href="#small-print" className="btn btn-line">Try it on a job post</a>
            </div>
          </div>
        </Field>

        <section id="small-print" className="slab bg-teal text-white">
          <div className="wrap">
            <h2 className="display max-w-[14ch] text-[clamp(42px,7vw,96px)] !text-white">It reads the small print.</h2>
            <p className="mb-10 mt-6 max-w-[56ch] text-white/85">The line that ends your application is usually near the bottom, after the free snacks. Jobhunt finds it before you spend an hour on the form. Try one, or paste a posting you are looking at.</p>
            <Reader />
          </div>
        </section>

        <section className="slab bg-lavender text-ink">
          <div className="wrap grid items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
            <div>
              <h2 className="display text-[clamp(42px,6vw,84px)]">Fills the form. Not the trick questions.</h2>
              <p className="mt-6 max-w-[48ch]">The Chrome extension types what you have already typed a hundred times. When a visa question is worded so a plain yes or no could be wrong, it leaves it blank and tells you.</p>
              <p className="mt-4 max-w-[48ch]">Before you submit, it shows your visa and salary answers once more. One wrong click there costs more than all the typing it saves.</p>
            </div>
            <FormDemo />
          </div>
        </section>

        <section className="slab bg-canvas">
          <div className="wrap">
            <h2 className="display max-w-[16ch] text-[clamp(42px,7vw,96px)]">Sending fewer works better.</h2>
            <figure className="mt-12">
              <div className="space-y-6">
                {([["11 to 20 applications", 8, "#1a3a3a", "text-white"], ["100 or more", 2.4, "#e8b94a", "text-ink"]] as const).map(([who, rate, color, tone]) => (
                  <div key={who}>
                    <p className="mb-2 font-semibold text-ink">{who}</p>
                    <div className={`flex h-[clamp(72px,9vw,120px)] items-center justify-end rounded-r-2xl px-5 ${tone}`} style={{ width: `${rate * 12.5}%`, background: color }}><span className="display whitespace-nowrap text-[clamp(28px,4.4vw,60px)] !text-current">{rate}%</span></div>
                  </div>
                ))}
              </div>
              <figcaption className="mt-6 max-w-[62ch] text-[15px]">Share of applications that led to an interview, by how many a person sent. From applications people logged themselves in <a className="link" href="https://huntr.co/research/job-search-trends-q3-2026">Huntr&apos;s 2026 report</a>. It shows a pattern, not a guarantee: people who send fewer may also choose better. Helping you choose better is the idea here.</figcaption>
            </figure>
          </div>
        </section>

        <section id="privacy" className="slab bg-pink text-ink">
          <div className="wrap">
            <h2 className="sr-only">What Jobhunt will never have</h2>
            <dl>
              {NEVER.map(([no, why]) => (
                <div key={no} className="grid items-baseline gap-x-12 gap-y-2 border-b border-ink/30 py-6 first:pt-0 last:border-0 last:pb-0 lg:grid-cols-[1.7fr_1fr]">
                  <dt className="display text-[clamp(40px,7.2vw,104px)]">{no}</dt>
                  <dd className="max-w-[44ch] font-medium">{why}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="slab bg-canvas">
          <div className="wrap grid gap-x-20 gap-y-12 lg:grid-cols-[1fr_1.5fr]">
            <h2 className="display text-[clamp(42px,5vw,72px)]">And the rest of the job hunt.</h2>
            <dl className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
              {ALSO.map(([name, text]) => <div key={name}><dt className="text-[20px] font-semibold tracking-[-0.01em] text-ink">{name}</dt><dd className="mt-1.5">{text}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="download" className="slab bg-mint text-ink">
          <div className="wrap">
            <h2 className="display text-[clamp(42px,7vw,96px)]">Ten jobs, tomorrow morning.</h2>
            <div className="mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
              {(["mac", "windows", "extension"] as const).map((p) => <Get key={p} p={p} file={files[p]} />)}
            </div>
            <div className="mt-16 grid gap-10 rounded-[28px] bg-canvas p-7 sm:p-10 md:grid-cols-3">
              <div>
                <h3 className="text-[20px] font-semibold">Opening it on a Mac</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-[16px]">
                  <li>Drag Jobhunt into Applications and open it. macOS says it can&apos;t check the developer. Close that message.</li>
                  <li>Open System Settings, then Privacy &amp; Security, and scroll to Security.</li>
                  <li>Press <strong>Open Anyway</strong>. The button is there for about an hour. macOS asks once more, then it opens like any other app.</li>
                </ol>
              </div>
              <div>
                <h3 className="text-[20px] font-semibold">Opening it on Windows</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-[16px]">
                  <li>Unzip the folder and open Jobhunt.</li>
                  <li>If Windows shows a blue &ldquo;protected your PC&rdquo; box, press <strong>More info</strong>, then <strong>Run anyway</strong>.</li>
                </ol>
              </div>
              <div>
                <h3 className="text-[20px] font-semibold">Adding the extension</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-[16px]">
                  <li>Unzip it and open <code className="text-[14px]">chrome://extensions</code>.</li>
                  <li>Switch on Developer mode, press <strong>Load unpacked</strong> and choose the folder.</li>
                  <li>Paste the pairing code from Jobhunt&apos;s Settings.</li>
                </ol>
              </div>
              <p className="text-[15px] md:col-span-3">Those warnings are real and worth taking seriously with any app. Jobhunt is not registered with Apple or Microsoft. <a className="link" href={REPO}>The source code is public</a>, and you can build it yourself.</p>
            </div>
          </div>
        </section>

        <section id="questions" className="slab bg-canvas">
          <div className="wrap grid gap-x-20 gap-y-10 lg:grid-cols-[1fr_1.5fr]">
            <h2 className="display text-[clamp(42px,5vw,72px)]">Fair questions.</h2>
            <div>
              {FAQ.map(([q, a]) => (
                <details key={q} className="border-b border-hairline first:border-t">
                  <summary className="flex min-h-16 cursor-pointer items-center gap-4 py-4 text-[19px] font-semibold text-ink">{q}<svg className="plus ml-auto shrink-0" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M3 10h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></summary>
                  <p className="max-w-[62ch] pb-7">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="feedback" className="slab bg-peach text-ink">
          <div className="wrap grid items-start gap-x-20 gap-y-10 lg:grid-cols-2">
            <div>
              <h2 className="display text-[clamp(42px,6vw,84px)]">Tell us what it got wrong.</h2>
              <p className="mt-6 max-w-[46ch]">A posting it misread, a form it filled badly, a thing you wish it did. A person reads every message and answers in the same conversation. You don&apos;t need an account or an email address.</p>
            </div>
            <Composer />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

import Link from "next/link";
import { Mark } from "./Chrome";
import { SignOut } from "./SignIn";

export function AdminNav({ on, waiting }: { on: "stats" | "inbox"; waiting: number }) {
  return (
    <header className="border-b border-hairline">
      <nav aria-label="Admin" className="wrap flex min-h-16 flex-wrap items-center gap-1">
        <Link href="/" className="mr-3 flex min-h-11 items-center gap-2 font-display text-[20px] font-medium tracking-[-0.04em] text-ink"><Mark size={24} /> jobhunt</Link>
        {([["stats", "/admin", "Numbers"], ["inbox", "/admin/inbox", "Messages"]] as const).map(([k, href, text]) => (
          <Link key={k} href={href} aria-current={on === k ? "page" : undefined} className={`flex min-h-11 items-center gap-2 rounded-xl px-4 text-[15px] font-medium ${on === k ? "bg-ink text-white" : "text-body hover:bg-surface-card"}`}>
            {text}{k === "inbox" && waiting > 0 && <span className="rounded-full bg-pink px-2 text-[13px] font-semibold text-ink">{waiting}<span className="sr-only"> waiting for an answer</span></span>}
          </Link>
        ))}
        <span className="ml-auto"><SignOut /></span>
      </nav>
    </header>
  );
}

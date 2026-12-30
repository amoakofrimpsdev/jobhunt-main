import Link from "next/link";
import { REPO } from "@/lib/releases";

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect x="1" y="12" width="17" height="17" rx="6" fill="#1a3a3a" /><circle cx="20" cy="10" r="9" fill="#ff4d8b" /><circle cx="11" cy="20" r="5" fill="#e8b94a" />
    </svg>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-40 h-0">
      <div className="wrap pt-3">
        <nav aria-label="Main" className="flex h-14 items-center gap-1 rounded-2xl border border-hairline bg-canvas/95 pl-4 pr-1.5 backdrop-blur-sm">
          <Link href="/" className="mr-auto flex min-h-11 items-center gap-2.5 font-display text-[21px] font-medium tracking-[-0.04em] text-ink"><Mark size={26} /> jobhunt</Link>
          {[["/#small-print", "Small print"], ["/#privacy", "Privacy"], ["/#questions", "Questions"]].map(([href, text]) => (
            <Link key={href} href={href} className="hidden min-h-11 items-center rounded-xl px-3.5 text-[15px] font-medium text-body hover:text-ink md:flex">{text}</Link>
          ))}
          <Link href="/feedback" className="flex min-h-11 items-center rounded-xl px-3 text-[15px] font-medium text-body hover:text-ink sm:px-3.5">Feedback</Link>
          <Link href="/#download" className="btn btn-ink btn-sm">Download</Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink text-white">
      <div className="wrap flex flex-wrap items-center gap-x-7 gap-y-2 py-10 text-[15px]">
        <span className="mr-auto flex items-center gap-2.5 font-display text-[21px] tracking-[-0.04em]"><Mark size={26} /> jobhunt</span>
        {[["/feedback", "Feedback"], ["/privacy", "What this site counts"], [REPO, "Source code"], [`${REPO}/blob/main/LICENSE`, "MIT license"]].map(([href, text]) => (
          <a key={href} href={href} className="flex min-h-11 items-center text-white/80 underline-offset-4 hover:text-white hover:underline">{text}</a>
        ))}
      </div>
    </footer>
  );
}

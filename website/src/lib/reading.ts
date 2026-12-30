// The app's own posting reader, as the "small print" demo shows it. src/from-app is copied from the app before every
// dev, build and test run (package.json, "from-app"), so it is never edited here.
import { parseStatements, visaBlocker, type BlockerReason } from "../from-app/parse/statements";

export type Reading = { verdict: "no" | "ask" | "yes" | "clear"; title: string; why: string; quote: string };

const NO: Record<BlockerReason, [string, string]> = {
  clearance: ["Needs a clearance", "Security clearances go to US citizens, so an application from a visa holder ends here."],
  citizenship: ["US citizens only", "The posting limits this job to citizens."],
  no_sponsorship: ["Won't sponsor", "The employer says it will not sponsor a visa."],
  restricted: ["Closed to visa holders", "Open to US persons only, or closed to people working on OPT or CPT."],
};

export function read(text: string): Reading {
  const s = parseStatements(text);
  const b = visaBlocker("", text, s);
  if (b) return { verdict: "no", title: NO[b.reason][0], why: NO[b.reason][1], quote: b.text };
  if (s.exportControl) return { verdict: "ask", title: "Ask first", why: "It names export-control rules but not who may apply. Worth one question to the recruiter.", quote: s.evidence.exportControl ?? "" };
  if (s.sponsorship === "yes") return { verdict: "yes", title: "Will sponsor", why: "The posting offers sponsorship in its own words.", quote: s.evidence.sponsorship ?? "" };
  return { verdict: "clear", title: "Nothing rules you out", why: s.eVerify ? "And the employer uses E-Verify, which a STEM OPT extension needs." : "No line here closes the job to someone on a visa.", quote: s.eVerify ? s.evidence.eVerify ?? "" : "" };
}

/** Where the quoted words sit in the text: the reader trims a long line and marks the cuts with "…". */
export function locate(text: string, quote: string): [number, number] | null {
  const q = quote.replace(/^…|…$/g, "").trim();
  const at = q ? text.indexOf(q) : -1;
  return at < 0 ? null : [at, at + q.length];
}

const intro = "Software Engineer I\n\nYou'll build and run the services our customers use every day, with a team that reviews each other's work.\n\n• 0–2 years of experience with Python, Java or Go\n• Comfortable with SQL and Git\n";
export const SAMPLES: { name: string; verdict: Reading["verdict"]; text: string }[] = [
  { name: "The buried one", verdict: "no", text: `${intro}• Applicant must be a U.S. citizen, lawful permanent resident, refugee or asylee to comply with export regulations\n\nWe offer great benefits and a flexible schedule.` },
  { name: "The polite no", verdict: "no", text: `${intro}\nPlease note that we are unable to sponsor employment visas for this position at this time.` },
  { name: "The scary-looking yes", verdict: "clear", text: `${intro}\nPreferred qualifications\n• Active security clearance is a plus, but not required\n\nWe participate in E-Verify.` },
  { name: "The one that sponsors", verdict: "yes", text: `${intro}\nVisa sponsorship is available for this role, including H-1B transfers.` },
];

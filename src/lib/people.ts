// LinkedIn people searches for one job, as plain links the person opens in their own browser. Jobhunt never contacts
// or reads LinkedIn: it only writes the address of a search, and LinkedIn shows the results to the signed-in person.

import type { PeopleStep } from "./types";

type Job = { company: string; title: string; department: string; posting: string; skills: string[]; applied: boolean };
/** Where the person studied and worked, as a profile would write it. */
export type Past = { schools: string[]; employers: string[] };

/** A company name as LinkedIn would list it: legal endings dropped ("Acme, Inc." -> "Acme"). */
export function companyTerm(company: string): string {
  return company.replace(/[,\s]+(inc|llc|ltd|corp|corporation|co|company|plc|gmbh|l\.?p)\.?$/i, "").replace(/"/g, "").trim();
}

// Who usually manages the role a title names. A guess from the title's words, shown as "likely".
const MANAGERS: Array<[RegExp, string]> = [
  [/\b(machine learning|ml|ai|data scien|research scien)/i, "machine learning manager"],
  [/\b(data engineer|analytics engineer)/i, "data engineering manager"],
  [/\b(data anal|business intelligence|bi anal|analytics)/i, "analytics manager"],
  [/\b(product manager|product owner)/i, "director of product"],
  [/\b(design|ux|ui\/ux|user experience)/i, "design manager"],
  [/\b(security|infosec)/i, "security manager"],
  [/\b(engineer|developer|software|swe|sre|devops|programmer|full[- ]?stack|front[- ]?end|back[- ]?end)/i, "engineering manager"],
  [/\bmarketing/i, "marketing manager"],
  [/\b(sales|account executive|business development)/i, "sales manager"],
  [/\b(financ|accountant|accounting)/i, "finance manager"],
  [/\b(recruit|talent|people|human resources|hr)\b/i, "head of talent"],
  [/\b(operations|supply chain|logistics)/i, "operations manager"],
  [/\b(customer success|support)/i, "customer success manager"],
];

export function likelyManager(title: string, department: string): string {
  for (const [re, who] of MANAGERS) if (re.test(title)) return who;
  const dep = department.replace(/"/g, "").trim();
  return dep && dep.length <= 40 ? `${dep} manager` : "hiring manager";
}

/**
 * A people search. `company` fills the Company field of LinkedIn's "All filters", and `network` ticks the 1st or 2nd
 * connection chips. The company is in the keywords too, quoted, so the search stays on the employer either way.
 * The "Current companies" chip itself takes LinkedIn's own number for a company, which only LinkedIn knows.
 */
function search(company: string, words: string, network?: Array<"F" | "S">): string {
  const params: Record<string, string> = { keywords: `"${company}"${words ? ` ${words}` : ""}`, company, origin: "FACETED_SEARCH" };
  if (network) params.network = JSON.stringify(network);
  // Spaces as %20: LinkedIn reads a "+" in the address as a plus sign.
  const query = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  return `https://www.linkedin.com/search/results/people/?${query}`;
}

// "This role reports to the Senior Director, Safety." Kept only when the words name a boss.
const REPORTS = /\b[Rr]eport(?:s|ing)?\s+(?:directly\s+)?(?:in)?to\s+(?:the|our|a|an)?\s*((?:(?:[A-Z][\w&/-]*|of|and|&),?\s*){1,8})/;
const BOSS = /\b(?:manager|director|head|lead|leader|vp|vice president|president|chief|officer|c[teof]o|supervisor|partner|principal)\b/i;

/** The title of the person the job reports to, when the posting gives it. */
export function statedManager(posting: string): string | null {
  const said = REPORTS.exec(posting)?.[1].replace(/[\s,]+$/, "").replace(/(?:[\s,]+(?:of|and|&))+$/, "").replace(/[\s,]+$/, "");
  return said && said.length <= 60 && BOSS.test(said) ? said : null;
}

/** The team, when the posting names one: "join our Payments team". */
export function statedTeam(posting: string): string | null {
  const team = /\b(?:[Jj]oin|on|within|part of)\s+(?:the|our)\s+((?:[A-Z][\w&/-]*\s+){1,4})team\b/.exec(posting)?.[1].trim();
  return team && !/^(?:Our|The|Global|Entire|Whole)$/.test(team) ? team : null;
}

/** The job's title without what only this opening has: "Software Engineer II, Payments (Remote)" -> "Software Engineer". */
export function plainTitle(title: string): string {
  const parts = title.replace(/\(.*?\)/g, " ").split(/\s+[-–—|]\s+|,/).map((said) => ({
    said, plain: said.replace(/\b(?:[IV]{1,3}|level\s+\d+|\d+|new grad(?:uate)?|entry[- ]level|early career|intern(?:ship)?|summer|fall|spring|winter)\b/gi, " ").replace(/"/g, "").replace(/\s+/g, " ").trim(),
  })).filter((x) => x.plain);
  return (parts.find((x) => ROLE.test(x.said)) ?? parts[0])?.plain ?? title;
}

/** The note, without its optional sentence when that would pass the 200 characters a free LinkedIn account may send
 *  with an invitation. Ten are left for the name. */
const note = (start: string, extra: string, end: string) => `${start}${extra && (start + extra + end).length <= 196 ? extra : ""}${end}`;

const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0] ?? "");

/**
 * Who to write to about a job, the likeliest to answer first, each with the searches that find them and a short note
 * to start from. The notes say only what the profile and the resumes say. "[name]" is filled in on screen.
 */
export function peopleSteps(job: Job, past: Past): PeopleStep[] {
  const company = companyTerm(job.company);
  if (!company) return [];
  const title = plainTitle(job.title);
  const doing = `${job.applied ? "I just applied" : "I'm applying"} for ${title.length <= 45 ? title : "a job"} at ${company}`;
  const stated = statedManager(job.posting);
  const manager = stated ?? likelyManager(job.title, job.department);
  const team = statedTeam(job.posting);
  const same = (a: string, b: string) => companyTerm(a).toLowerCase() === companyTerm(b).toLowerCase();
  const employers = past.employers.filter((e) => !same(e, company)).slice(0, 4);
  const schools = past.schools.slice(0, 3);
  const skills = job.skills.length ? ` My background includes ${list(job.skills.slice(0, 2))}.` : "";
  const early = /\b(intern|internship|new grad|graduate|university|campus|entry[- ]level)\b/i.test(job.title);
  const steps: PeopleStep[] = [
    {
      key: "known", title: "People you already know", why: "They can refer you, which beats any message to a stranger.",
      searches: [{ label: "My connections", url: search(company, "", ["F"]) }, { label: "Friends of friends", url: search(company, "", ["S"]) }],
      message: note(`Hi [name], ${doing} and saw you're there. Would you be up for referring me?`, " Happy to send my resume.", ""),
    },
  ];
  if (schools.length) steps.push({
    key: "school", title: "People from your school", why: "You have something in common before you say a word.",
    searches: schools.map((s) => ({ label: s, url: search(company, `"${s}"`) })),
    message: `Hi [name], we both went to ${/^University\b/.test(schools[0]) ? "the " : ""}${schools[0]}. ${doing}. Could I ask you two quick questions?`,
  });
  if (employers.length) steps.push({
    key: "coworker", title: "People from places you've worked", why: "They know the kind of work you did.",
    searches: employers.map((e) => ({ label: companyTerm(e), url: search(company, `"${companyTerm(e)}"`) })),
    message: `Hi [name], we've both worked at ${companyTerm(employers[0])}. ${doing}. Could I ask you two quick questions?`,
  });
  steps.push(
    {
      key: "peer", title: "Someone doing this job", why: team ? `The posting names the ${team} team. Look for it on their profile.` : "Often easier to reach than a manager, and they know what the team looks for.",
      searches: [{ label: title, url: search(company, `"${title}"`) }, ...(team ? [{ label: `${team} team`, url: search(company, `"${team}"`) }] : [])],
      message: note(`Hi [name], ${doing}, and your work looks close to it. Could I ask you a question or two about the team?`, " A short reply is plenty.", ""),
    },
    {
      key: "manager", title: "The hiring manager", why: stated ? "The posting says who this job reports to." : "A guess from the job title. Check their profile before you write.",
      searches: [{ label: manager, url: search(company, `"${manager}"`) }],
      message: note(`Hi [name], ${doing}, which I think is near your team.`, skills, " Is there someone I should talk to?"),
    },
    {
      key: "recruiter", title: "Recruiters", why: "They can tell you if the job is still open, but they hear from a lot of people.",
      searches: [
        { label: "Recruiters", url: search(company, 'recruiter OR "talent acquisition" OR sourcer') },
        ...(early ? [{ label: "University recruiters", url: search(company, '"university recruiter" OR "campus recruiter" OR "early careers"') }] : []),
      ],
      message: note(`Hi [name], ${doing}.`, skills, " Is it still open, and is there anything you'd like to see from me?"),
    },
  );
  return steps;
}

// ---------------------------------------------------------------- reading schools and employers from resumes

const SCHOOL = /\b(?:University|College|Institute|Polytechnic|Academy)\b/;
const RANGE = /\(?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+|\d{1,2}\/)?(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:present|current|now|today|(?:[a-z]{3,9}\.?\s+|\d{1,2}\/)?(?:19|20)\d{2})\)?/i;
const SECTION = /^\s*(?:(?:work|professional|relevant|research)\s+)?(experience|employment(?:\s+history)?|education|skills|technical skills|projects|certifications?|publications|awards|honou?rs|leadership.*|activities|volunteer\w*|summary)\s*:?\s*$/i;
const ROLE = /\b(?:engineer|developer|programmer|analyst|scientist|designer|manager|director|trainer|teacher|tutor|instructor|facilitator|assistant|associate|consultant|coordinator|specialist|administrator|technician|intern|internship|lead|head|officer|volunteer|researcher|fellow|representative|architect|accountant|nurse|founder|clerk|cashier|supervisor)\b/i;
const ASIDE = /^(?:remote|hybrid|on-?site|part[- ]?time|full[- ]?time|contract|freelance|co-?op|inc\.?|llc|ltd\.?|[A-Z]{2}|usa|uk|united states|united kingdom)$/i;

const pieces = (line: string) => line.replace(RANGE, "\t").replace(/\(.*?\)/g, "\t").split(/\s*[,|\t•·]\s*|\s+[-–—\/]\s+|\s{3,}|\s+at\s+/).map((x) => x.trim()).filter(Boolean);
const named = (x: string) => /^[A-Z0-9]/.test(x) && x.length <= 60 && x.split(/\s+/).length <= 7 && !/[.;:]$/.test(x.replace(/\b(?:Inc|Ltd|Co|Corp)\.$/, ""));

/** Schools and employers the resumes name, the ones most of them agree on first. Shown to the person to correct. */
export function pastIn(resumes: string[]): Past {
  const found = { schools: new Map<string, { name: string; n: number }>(), employers: new Map<string, { name: string; n: number }>() };
  for (const text of resumes) {
    const seen = new Set<string>();
    const add = (kind: keyof Past, name: string) => {
      const key = companyTerm(name).toLowerCase();
      if (seen.has(kind + key)) return;
      seen.add(kind + key);
      const had = found[kind].get(key);
      if (had) had.n++; else found[kind].set(key, { name: companyTerm(name), n: 1 });
    };
    const lines = text.split("\n").map((l) => l.trim());
    let section = "";
    lines.forEach((line, i) => {
      const heading = SECTION.exec(line);
      if (heading) { section = heading[1].toLowerCase(); return; }
      const bullet = /^[•·*▪-]/.test(line);
      if (section === "education") {
        const school = !bullet && pieces(line).find((x) => SCHOOL.test(x) && named(x));
        if (school) add("schools", school);
        return;
      }
      if (!/^(?:experience|employment)/.test(section) || bullet || !RANGE.test(line)) return;
      // The employer is on the line with the dates, or, when that has only the job title, on the line beside it.
      const employer = (l: string | undefined) => (l && !/^[•·*▪-]/.test(l) && !SECTION.test(l) && l.length <= 110 ? pieces(l).find((x) => named(x) && !ROLE.test(x) && !ASIDE.test(x)) : undefined);
      const name = employer(line) ?? (lines[i - 1]?.length <= 60 ? employer(lines[i - 1]) : undefined) ?? employer(lines[i + 1]);
      if (name) add("employers", name);
    });
  }
  // With several resumes, a name only one of them has is as likely a misreading as an employer.
  const best = (m: Map<string, { name: string; n: number }>) => [...m.values()].filter((x) => resumes.length < 4 || x.n > 1).sort((a, b) => b.n - a.n).slice(0, 6).map((x) => x.name);
  return { schools: best(found.schools), employers: best(found.employers) };
}

// Real counts from one copy of Jobhunt on 30 December 2026, for a made-up person: a new software graduate with ten
// common skills, looking in the United States. Counted with the app's own rules and score.
export const COUNTED = "30 December 2026";
export const BOARDS = 5322;
export const OPEN = 1_282_843;

export type Step = { count: number; label: string; text: string; visa?: true };
export const STEPS: Step[] = [
  { count: 816_340, label: "are in your country", text: "You pick the United States, the United Kingdom, or both. Everything else drops away first." },
  { count: 163_035, label: "went up in the last 30 days", text: "Old postings are where evenings go to waste. A job the employer closes disappears on the next read." },
  { count: 1_319, label: "actually fit", text: "Role, skills and level, scored with rules you can read. The same resume and the same job always give the same number, and 90 is rare on purpose." },
  { count: 1_127, label: "would let you apply", text: "192 of the jobs that fit say no in the small print: 64 want a clearance, 52 take US persons only or refuse OPT, 43 won't sponsor, 33 want citizens. That is one in seven.", visa: true },
  { count: 370, label: "are at employers who sponsor", text: "Checked against the Labor Department's own H-1B filings. A record of sponsoring is not a promise, but no record is a warning.", visa: true },
];

export type Pick = { score: number; title: string; company: string; place: string; pay: string };
const p = (score: number, title: string, company: string, place: string, pay = ""): Pick => ({ score, title, company, place, pay });
export const TEN: Record<"visa" | "any", Pick[]> = {
  visa: [
    p(88, "Software Engineer, Product (New Grad)", "Cybernetic Labs", "San Francisco", "$145k – $330k"),
    p(87, "Software Engineer", "Robinhood", "Menlo Park, CA", "$137k – $158k"),
    p(85, "Software Engineer", "January", "New York City", "$151k – $170k"),
    p(84, "Software Engineer, Planning", "Multiply Labs", "San Francisco", "$120k – $170k"),
    p(82, "Frontend Software Engineer, Early Career", "Roblox", "San Mateo, CA", "$153k"),
    p(82, "Software Engineer, Data Platform", "Benchling", "San Francisco", "$136k – $166k"),
    p(82, "Software Engineer I", "Zotec Partners", "Carmel, IN"),
    p(81, "Software Engineer", "Charta Health", "San Francisco or New York", "$149k – $305k"),
    p(80, "Software Engineer, Backend", "Base Power", "Austin, TX"),
    p(80, "Associate Software Engineer", "PowerSchool Group", "Plano, TX", "$59k – $93k"),
  ],
  any: [
    p(88, "Software Engineer, Product (New Grad)", "Cybernetic Labs", "San Francisco", "$145k – $330k"),
    p(87, "Software Engineer", "Robinhood", "Menlo Park, CA", "$137k – $158k"),
    p(87, "Junior Software Engineer", "SteerBridge", "Vienna, VA", "$75k – $110k"),
    p(87, "Software Engineer", "TriNet", "Atlanta or remote", "$90k – $168k"),
    p(86, "Software Engineer DOLCE", "Talkiatry", "Remote", "$130k – $145k"),
    p(86, "Software Engineer, New Grad", "Hedge Specialty", "San Francisco", "$150k – $180k"),
    p(85, "Software Engineer", "Meow", "New York City"),
    p(85, "Software Engineer", "January", "New York City", "$151k – $170k"),
    p(84, "Software Engineer I, React", "Lean TECHniques", "Remote", "$75k – $90k"),
    p(84, "Software Engineer, Planning", "Multiply Labs", "San Francisco", "$120k – $170k"),
  ],
};

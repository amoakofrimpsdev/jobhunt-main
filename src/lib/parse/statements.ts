// What the posting itself says about visa sponsorship, security clearance, citizenship and E-Verify, with the words
// it used. Carried over from jobleft's parser. Equal-opportunity boilerplate ("without regard to citizenship") is
// not a statement about the job.
import { snippet } from "../text";

export type Sponsorship = "yes" | "no" | null;
export type BlockerReason = "clearance" | "citizenship" | "no_sponsorship" | "restricted";

export type Statements = {
  sponsorship: Sponsorship;
  clearanceRequired: boolean | null;
  usCitizenOnly: boolean | null;
  eVerify: boolean | null;
  /** Open to US persons only (citizens, green card holders), or closed to people working on OPT or CPT. */
  restricted: boolean;
  /** Names export-control rules (ITAR, EAR) without saying who may apply: a warning, not a limit. */
  exportControl: boolean;
  evidence: Partial<Record<"sponsorship" | "clearanceRequired" | "usCitizenOnly" | "eVerify" | "restricted" | "exportControl", string>>;
};

const SPONSOR_NO = /\b(?:not\s+(?:be\s+)?(?:considering|accepting)\b[^.;\n]{0,80}\bsponsorship|(?:unable|not\s+able|cannot|can\s*not|can't|will\s+not|won't|do(?:es)?\s+not|don't|doesn't|is\s+not\s+able\s+to|are\s+not\s+able\s+to)\s+(?:currently\s+)?(?:to\s+)?(?:offer\s+|provide\s+|support\s+)?(?:visa\s+|h-?1b\s+|employment\s+|work\s+|skilled\s+worker\s+(?:visa\s+)?)?sponsor(?:ship|ing)?|no\s+(?:visa\s+|h-?1b\s+|employment\s+)?sponsorship|sponsorship\s+(?:is\s+)?(?:not\s+(?:available|offered|provided|possible)|unavailable)|without\s+(?:the\s+need\s+for\s+)?(?:current\s+or\s+future\s+|future\s+|any\s+)?(?:visa\s+|employer\s+|employment\s+|company\s+)?sponsorship|not\s+eligible\s+for\s+(?:visa\s+|skilled\s+worker\s+)?sponsorship|(?:must|will\s+need\s+to|need\s+to)\s+already\s+have\s+(?:the\s+|an?\s+)?(?:full\s+|existing\s+|current\s+|unrestricted\s+)?right\s+to\s+work\s+in\s+the\s+(?:uk|united\s+kingdom)|not\s+(?:be\s+)?(?:providing|offering|sponsoring)\s+(?:visa\s+)?sponsorship|sponsorship\s+will\s+not\s+be\s+(?:provided|offered|available|considered)|(?:do(?:es)?\s+not|don't|doesn't|will\s+not|won't|must\s+not|cannot)\s+(?:now\s+or\s+in\s+the\s+future\s+|currently\s+or\s+in\s+the\s+future\s+|now\s+or\s+later\s+|now\s+or\s+at\s+any\s+time\s+in\s+the\s+future\s+)?(?:require|need)\s+(?:(?:visa|employer|employment|immigration|h-?1b|company)\s+)?sponsorship|(?:not|never)\s+(?:now\s+or\s+in\s+the\s+future|currently\s+or\s+in\s+the\s+future)\s+(?:require|need)\s+(?:(?:visa|employer|employment|immigration|h-?1b|company)\s+)?sponsorship)\b/i;
const SPONSOR_YES = /\b(?:(?:we|company|employer|[A-Z][\w&]+)\s+(?:will|can|do(?:es)?|is\s+able\s+to|are\s+able\s+to|may)\s+(?:consider\s+)?(?:offer\s+|provide\s+)?(?:visa\s+|h-?1b\s+)?sponsor(?:ship)?(?!\s+(?:the|our|events?|a\s+team))|(?:visa|h-?1b|employment)\s+sponsorship\s+(?:is\s+)?(?:available|offered|provided|possible)|sponsorship\s+(?:is\s+)?(?:available|offered|provided)|(?:willing|open)\s+to\s+sponsor|will\s+sponsor\s+(?:visas?|h-?1b|qualified|the\s+right)|offers?\s+(?:visa|h-?1b)\s+sponsorship|sponsorship\s+for\s+(?:qualified|eligible)\s+candidates|(?:skilled\s+worker|tier\s*2)\s+(?:visa\s+)?sponsorship\s+(?:is\s+|may\s+be\s+)?(?:available|offered|provided|possible|considered)|require\s+(?:current\s+)?skilled\s+worker\s+sponsorship\s+to\s+work\s+in\s+the\s+uk\s+are\s+welcome|(?:can|will|able\s+to)\s+(?:offer|provide)\s+(?:a\s+)?(?:certificate\s+of\s+sponsorship|skilled\s+worker\s+visa))\b/i;
const CLEARANCE_REQ = /\b(?:(?:active|current|existing)\s+)?(?:ts\/sci|top\s+secret(?:\/sci)?|secret|public\s+trust|dod|doe\s+[lq]|q|l)\s+(?:level\s+)?(?:security\s+)?clearance(?:\s+with\s+(?:full[- ]scope\s+|ci\s+)?poly(?:graph)?)?\s+(?:is\s+)?(?:required|needed|mandatory)|\b(?:must|required\s+to|need\s+to|should)\s+(?:have|hold|possess|maintain|obtain|be\s+able\s+to\s+obtain|be\s+eligible\s+(?:to|for))\s+(?:an?\s+)?(?:active\s+|current\s+)?(?:(?:ts\/sci|top\s+secret|secret|public\s+trust|dod|government|federal|u\.?s\.?\s+government)\s+)?(?:security\s+)?clearance|\bclearance\s+(?:is\s+)?required\b|\brequires?\s+(?:an?\s+)?(?:active\s+)?(?:ts\/sci|top\s+secret|secret|security)\s+clearance|\bability\s+to\s+(?:obtain|get)\s+(?:and\s+maintain\s+)?(?:an?\s+)?(?:(?:ts\/sci|top\s+secret|secret|public\s+trust|dod|government|federal)\s+)?(?:security\s+)?clearance\b|\b(?:active|current)\s+(?:ts\/sci|top\s+secret|secret)\s+clearance\b/i;
const CLEARANCE_NO = /\b(?:no\s+(?:security\s+)?clearance\s+(?:is\s+)?(?:required|needed)|(?:security\s+)?clearance\s+(?:is\s+)?not\s+required|does\s+not\s+require\s+(?:a\s+)?(?:security\s+)?clearance)\b/i;
const CITIZEN_ONLY = /\b(?:(?:must|required\s+to|need\s+to)\s+be\s+(?:a\s+)?(?:u\.?\s?s\.?|united\s+states|american)\s+citizens?\b(?!\s+or\b)(?!\s+and\s+(?:lawful|permanent|green|national))(?!\s*(?:,|\/)\s*(?:or\s+)?(?:green\s+card|permanent|lawful|national))|(?:u\.?\s?s\.?|united\s+states)\s+citizenship\s+(?:is\s+)?(?:required|mandatory|a\s+requirement)|(?:open|available)\s+(?:only\s+)?to\s+(?:u\.?\s?s\.?|united\s+states)\s+citizens\s+only|(?:u\.?\s?s\.?|united\s+states)\s+citizens\s+only|only\s+(?:u\.?\s?s\.?|united\s+states)\s+citizens|requires?\s+(?:u\.?\s?s\.?|united\s+states)\s+citizenship|(?:british|uk)\s+(?:citizens|nationals)\s+only|must\s+be\s+(?:a\s+)?(?:british|uk)\s+(?:citizen|national)(?!\s+or\b)(?!\s*(?:,|\/)))\b/i;
const CITIZEN_OR_PR = /\b(?:u\.?\s?s\.?|united\s+states)\s+citizens?\s*(?:,|\/|or)\s*(?:or\s+)?(?:(?:lawful\s+)?permanent\s+residents?|green\s+card\s+holders?|u\.?s\.?\s+nationals?)|\bu\.?s\.?\s+persons?\b/i;
// A STEM OPT extension needs an E-Verify employer.
const E_VERIFY = /\be-?\s?verify\b/i;
const E_VERIFY_NO = /\b(?:(?:does|do|will)\s+not|doesn't|don't|won't|not(?:\s+an?)?|never)\s+(?:currently\s+)?(?:participate\s+in|use|enrolled\s+in|enroll\s+in|registered\s+(?:with|in)|an?\s+)?\s*e-?\s?verify\b/i;
const EEO = /\b(?:without\s+regard\s+to|regardless\s+of|discriminat\w*|protected\s+(?:veteran|class|characteristic)|equal\s+(?:employment\s+)?opportunity|e-?verify|i-9|form\s+i-9|export\s+control\s+laws?|itar|ear)\b/i;

// "US persons" are citizens, green card holders, refugees and asylees: nobody on F-1, OPT or H-1B.
const US_PERSON = /\bu\.?\s?s\.?\s+persons?\b|\b(?:u\.?\s?s\.?|united\s+states)\s+(?:citizens?(?:hip)?|nationals?)\b(?:u\.s\.|[^.;\n•]){0,60}?\b(?:permanent\s+residen(?:ts?|ce|cy)|green\s+card)/gi;
const ONLY = /\b(?:must|only|required?|requires|requirement|limited\s+to|restricted\s+to|open\s+to|need\s+to\s+be|have\s+to\s+be|applicants?\s+(?:should|shall)\s+be)\b/i;
/** The same sentence also lets in people with a work permit, or only describes the law or a preference. */
const ALSO_OTHERS = /\b(?:otherwise\s+)?(?:legally\s+)?authori[sz]ed\s+to\s+work|\bwork\s+(?:visa|permit|authori[sz]ation)|\bvisa\s+holders?|\bencouraged\b|\bwelcome\b|\bregardless\b|\bwithout\s+regard\b|\bdiscriminat|\bmay\s+need\s+to\b|\bnot\s+(?:be\s+)?(?:required|limited|restricted)/i;
const NO_OPT = /\b(?:[Nn]o|[Nn]ot|NOT|NO|[Uu]nable|[Cc]annot|[Cc]an['’]t|[Dd]on['’]t|[Ww]on['’]t)\b(?:(?!\b(?:but|however|except|only|limited)\b)(?!LIMITED)[^.;\n•]){0,60}\b(?:OPT|CPT|F-?1)\b(?!-)|\b(?:OPT|CPT|F-?1)\b[^.;,\n•]{0,40}\b(?:not\s+(?:be\s+)?(?:accepted|eligible|considered|supported|permitted)|ineligible)\b/;
const EXPORT_CONTROL = /\b(?:ITAR|International\s+Traffic\s+in\s+Arms|EAR99|Export\s+Administration\s+Regulations|export[- ]control(?:led|s)?)\b/;

type Hit = { index: number; end: number };

function find(re: RegExp, text: string): Hit | null {
  const m = re.exec(text);
  return m ? { index: m.index, end: m.index + m[0].length } : null;
}

function notEeo(text: string, hit: Hit | null): hit is Hit {
  if (!hit) return false;
  const s = text.slice(Math.max(0, hit.index - 80), Math.min(text.length, hit.end + 40));
  return !/\bwithout\s+regard\s+to\b|\bregardless\s+of\b|\bdiscriminat/i.test(s);
}

/** The clause around a match: from the last full stop, semicolon or line break to the next. "U.S." ends nothing. */
function clause(text: string, from: number, to: number): { start: number; end: number } {
  const stop = /(?<!\b[A-Za-z])[.!?](?=\s|$)|[;\n•]/g;
  let start = Math.max(0, from - 300);
  for (const m of text.slice(start, from).matchAll(stop)) start = Math.max(0, from - 300) + m.index + 1;
  stop.lastIndex = to;
  return { start, end: Math.min(stop.exec(text)?.index ?? text.length, to + 300) };
}

/** Whether a match is only a preference: its own clause says so, or it is listed under a heading that does. */
function onlyPreferred(text: string, from: number, to: number): boolean {
  const c = clause(text, from, to);
  if (SOFT.test(text.slice(c.start, c.end))) return true;
  // The heading above speaks for the bullets under it, not for a paragraph that follows them.
  if (!text.slice(text.lastIndexOf("\n", from) + 1).trimStart().startsWith("•")) return false;
  const above = text.slice(Math.max(0, from - 2500), from).split("\n").slice(0, -1);
  for (const line of above.reverse()) {
    const l = line.trim();
    if (l && !l.startsWith("•")) return l.length < 80 && SOFT.test(l);
  }
  return false;
}

/** null on a field = the posting says nothing about it. */
export function parseStatements(text: string): Statements {
  const out: Statements = { sponsorship: null, clearanceRequired: null, usCitizenOnly: null, eVerify: null, restricted: false, exportControl: false, evidence: {} };
  if (!text) return out;

  const evNo = find(E_VERIFY_NO, text);
  const evYes = evNo ? null : find(E_VERIFY, text);
  if (evNo) { out.eVerify = false; out.evidence.eVerify = snippet(text, evNo.index, evNo.end); }
  else if (evYes) { out.eVerify = true; out.evidence.eVerify = snippet(text, evYes.index, evYes.end); }

  const no = find(SPONSOR_NO, text);
  const yes = find(SPONSOR_YES, text);
  if (notEeo(text, no)) {
    out.sponsorship = "no";
    out.evidence.sponsorship = snippet(text, no.index, no.end);
  } else if (notEeo(text, yes) && !/\bnot\b|\bno\b|\bunable\b/i.test(text.slice(Math.max(0, yes.index - 20), yes.index))) {
    out.sponsorship = "yes";
    out.evidence.sponsorship = snippet(text, yes.index, yes.end);
  }

  const cr = find(CLEARANCE_REQ, text);
  const cn = find(CLEARANCE_NO, text);
  if (cn) { out.clearanceRequired = false; out.evidence.clearanceRequired = snippet(text, cn.index, cn.end); }
  else if (cr && !onlyPreferred(text, cr.index, cr.end)) {
    out.clearanceRequired = true;
    out.evidence.clearanceRequired = snippet(text, cr.index, cr.end);
  }

  const co = find(CITIZEN_ONLY, text);
  const pr = find(CITIZEN_OR_PR, text);
  if (notEeo(text, co) && !(pr && Math.abs(pr.index - co.index) < 40)) {
    out.usCitizenOnly = true;
    out.evidence.usCitizenOnly = snippet(text, co.index, co.end);
  } else if (notEeo(text, pr) && !EEO.test(text.slice(Math.max(0, pr.index - 60), pr.index))) {
    out.usCitizenOnly = false;
    out.evidence.usCitizenOnly = snippet(text, pr.index, pr.end);
  }

  for (const m of text.matchAll(US_PERSON)) {
    const end = m.index + m[0].length;
    const c = clause(text, m.index, end);
    const words = text.slice(c.start, c.end);
    if (!ONLY.test(words) || ALSO_OTHERS.test(words) || onlyPreferred(text, m.index, end)) continue;
    out.restricted = true;
    out.evidence.restricted = snippet(text, m.index, end);
    break;
  }
  const opt = out.restricted ? null : find(NO_OPT, text);
  if (opt) { out.restricted = true; out.evidence.restricted = snippet(text, opt.index, opt.end); }
  const ec = out.restricted ? null : find(EXPORT_CONTROL, text);
  if (ec) { out.exportControl = true; out.evidence.exportControl = snippet(text, ec.index, ec.end); }
  return out;
}

// Clearance words as postings really write them ("TS/SCI w/ poly", "must be clearable"): wider than CLEARANCE_REQ,
// which wants a full sentence. Used where a miss costs more than a false alarm.
const CLEARANCE_WORDS = /\b(?:ts\s?\/\s?sci|top\s+secret|polygraph|(?:ci|fs|full[- ]scope)\s+poly|(?:security|secret|dod|doe|government|federal|interim|active|current)\s+clearances?|public\s+trust\s+(?:position|role|clearance|level|eligib\w+|suitability|background|investigation|determination)|clearance\s+(?:level|type|requirements?|required|eligib\w+)|(?:obtain|maintain|hold|possess|have)\s+(?:an?\s+|and\s+maintain\s+an?\s+)?(?:\w+\s+){0,2}clearance|clearable|cleared\s+(?:position|role|candidates?|professionals?|personnel)|(?:sc|dv|ctc|nppv\s?\d?)\s+(?:level\s+)?clear(?:ance|ed)|developed\s+vetting|security\s+check\s+\(sc\))\b/gi;
const SOFT = /\b(?:prefer(?:red|ably)?|a\s+plus|nice\s+to\s+have|desired|desirable|bonus|not\s+required|optional|valuable|an\s+advantage|helpful|beneficial|may\s+be\s+necessary|(?:certain|some)\s+(?:roles|positions|jobs)|may\s+(?:be\s+)?require)/i;
const VISA_WORDS = /clearance|cleared|clearable|citizen|sponsor|secret|ts\s?\/\s?sci|poly|public\s+trust|u\.?s\.?\s+persons?|right\s+to\s+work|vetting|nationals?\s+only|\bopt\b|\bcpt\b|\bf-?1\b/i;

/**
 * Why a person who needs sponsorship cannot take this job, in the posting's own words; null when it names no such
 * limit. A clearance that is only preferred is not a limit.
 */
export function visaBlocker(title: string, text: string, s: Statements): { reason: BlockerReason; text: string } | null {
  if (!VISA_WORDS.test(title) && !VISA_WORDS.test(text)) return null;
  if (s.sponsorship === "no") return { reason: "no_sponsorship", text: s.evidence.sponsorship ?? "" };
  if (s.usCitizenOnly === true) return { reason: "citizenship", text: s.evidence.usCitizenOnly ?? "" };
  if (s.restricted) return { reason: "restricted", text: s.evidence.restricted ?? "" };
  const maybe = /\b(?:certain|some)\s+(?:roles|positions|jobs)\b|\bmay\s+(?:be\s+)?require/i;
  if (s.clearanceRequired === true && !maybe.test(s.evidence.clearanceRequired ?? "")) return { reason: "clearance", text: s.evidence.clearanceRequired ?? "" };
  if (s.clearanceRequired === false) return null;
  if (/\b(?:clearance|cleared|ts\s?\/\s?sci|top\s+secret|poly)\b/i.test(title)) return { reason: "clearance", text: title };
  for (const m of text.matchAll(CLEARANCE_WORDS)) {
    const end = m.index + m[0].length;
    const around = text.slice(Math.max(0, m.index - 60), end + 160);
    // "Security Clearance Type:" with "None / Not required" on the next line.
    if (/^[^.]{0,60}\b(?:not\s+required|none|n\/a)\b/i.test(text.slice(end, end + 80))) continue;
    if (onlyPreferred(text, m.index, end) || /\bwithout\s+regard\s+to\b|\bregardless\s+of\b|\bdiscriminat/i.test(around)) continue;
    return { reason: "clearance", text: snippet(text, m.index, end) };
  }
  return null;
}

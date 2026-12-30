// What Jobhunt reads out of a posting's words: sponsorship, clearance and citizenship statements, level, years, pay,
// work model and country. These rules decide what gets hidden from someone who needs a visa, so they are pinned.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countryOf, levelOfTitle, payFromText, workModelOf, yearsRequired } from "../src/lib/parse/facts";
import { parseStatements, visaBlocker } from "../src/lib/parse/statements";
import { htmlToText, sanitizeHtml } from "../src/lib/text";

const blocker = (title: string, text: string) => visaBlocker(title, text, parseStatements(text))?.reason ?? null;

test("a posting that will not sponsor is a blocker", () => {
  assert.equal(parseStatements("We are unable to sponsor visas for this role.").sponsorship, "no");
  assert.equal(blocker("Data Analyst", "We are not considering applicants for this position that require any type of immigration sponsorship."), "no_sponsorship");
  assert.equal(blocker("Data Analyst", "Applicants must be authorized to work without the need for sponsorship now or in the future."), "no_sponsorship");
});

test("a posting that offers sponsorship is not a blocker", () => {
  const s = parseStatements("Visa sponsorship is available for qualified candidates.");
  assert.equal(s.sponsorship, "yes");
  assert.equal(blocker("Engineer", "Visa sponsorship is available for qualified candidates."), null);
});

test("equal-opportunity boilerplate is not a statement about the job", () => {
  const text = "We consider all applicants without regard to race, citizenship, or veteran status.";
  assert.equal(parseStatements(text).usCitizenOnly, null);
  assert.equal(blocker("Engineer", text), null);
});

test("citizenship and clearance requirements are blockers, preferences are not", () => {
  assert.equal(blocker("Engineer", "U.S. citizenship is required for this position."), "citizenship");
  assert.equal(blocker("Engineer", "Must have an active Top Secret clearance."), "clearance");
  assert.equal(blocker("Engineer", "An active security clearance is preferred but not required."), null);
  // Nobody on F-1 or OPT is a citizen or a permanent resident.
  assert.equal(blocker("Engineer", "Open to US citizens or permanent residents."), "restricted");
});

test("US-person and no-OPT wording is a blocker, export control alone is a warning", () => {
  for (const text of [
    "Due to ITAR regulations, you must be a U.S. person to be considered for this role.",
    "Must be a U.S. citizen, lawful permanent resident, refugee or asylee.",
    "Applicant must be a (i) U.S. citizen or national, (ii) U.S. lawful, permanent resident (aka green card holder), (iii) Refugee under 8 U.S.C. § 1157, or be eligible to obtain the required authorizations.",
    "This role is limited to U.S. Persons.",
    "We are not accepting OPT or CPT candidates at this time.",
    "Candidates on OPT are not eligible.",
  ]) assert.equal(blocker("Engineer", text), "restricted", text);
  assert.equal(blocker("Engineer", "All candidates must be U.S. citizens."), "citizenship");
  for (const text of [
    "Must be a U.S. citizen, permanent resident, or otherwise authorized to work in the United States.",
    "U.S. citizens and permanent residents are encouraged to apply.",
    "We do not discriminate against any U.S. person on the basis of citizenship.",
    "You must not opt out of the program. F-1 and OPT candidates welcome.",
    "Relocation is not offered but OPT is fine.",
  ]) assert.equal(blocker("Engineer", text), null, text);
  assert.equal(blocker("Engineer", "Must be a U.S. Citizen and successfully complete a background investigation."), "citizenship");
  assert.equal(blocker("Engineer", "Security Clearance Type:\n\nNone/Not Required"), null);
  const itar = parseStatements("This position works with ITAR controlled technology.");
  assert.ok(itar.exportControl && !itar.restricted);
});

test("a preference in one clause does not excuse a requirement in the next", () => {
  assert.equal(blocker("Engineer", "Ability to obtain and maintain an active Department of War (DoW) security clearance; an existing SECRET or higher clearance is preferred."), "clearance");
  assert.equal(blocker("Engineer", "Must hold a Secret clearance. Python experience preferred."), "clearance");
  assert.equal(blocker("Engineer", "Preferred qualifications\n• Python\n• Active security clearance\n• AWS"), null);
  assert.equal(blocker("Engineer", "Preferred\n• Python\n\nApplicants will be required to obtain and maintain a government security clearance."), "clearance");
  assert.equal(blocker("Engineer", "Requirements\n• Python\n• Active security clearance\n\nNice to have\n• AWS"), "clearance");
});

test("E-Verify participation is read both ways", () => {
  assert.equal(parseStatements("This employer participates in E-Verify.").eVerify, true);
  assert.equal(parseStatements("We do not participate in E-Verify.").eVerify, false);
  assert.equal(parseStatements("Great team, great snacks.").eVerify, null);
});

test("level comes from the title", () => {
  assert.equal(levelOfTitle("Senior Data Analyst"), "senior");
  assert.equal(levelOfTitle("Software Engineering Intern"), "intern");
  assert.equal(levelOfTitle("Staff Engineer"), "staff");
  assert.equal(levelOfTitle("Engineering Manager"), "manager");
  // A product manager is not a people manager.
  assert.equal(levelOfTitle("Product Manager"), null);
  assert.equal(levelOfTitle("Director of Finance"), "director");
  assert.equal(levelOfTitle("Data Analyst"), null);
});

test("years of experience asked for", () => {
  assert.equal(yearsRequired("5+ years of experience with SQL")?.min, 5);
  assert.equal(yearsRequired("Three years of professional experience in analytics")?.min, 3);
  assert.equal(yearsRequired("You must be at least 18 years old.")?.min ?? null, null);
  assert.equal(yearsRequired("With over 20 years of experience in logistics, Acme leads the field. You bring 3+ years of experience with SQL.")?.min, 3);
  assert.equal(yearsRequired("Our ideal candidate has 10+ years of experience in sales.")?.min, 10);
  assert.equal(yearsRequired("We have served customers for over 50 years.")?.min ?? null, null);
});

test("pay stated in the text", () => {
  assert.deepEqual(payFromText("The range is $120,000 - $150,000 per year."), { min: 120000, max: 150000, currency: "USD", period: "year" });
  assert.deepEqual(payFromText("Pay: $28.50 to $34.00 per hour"), { min: 28.5, max: 34, currency: "USD", period: "hour" });
  assert.equal(payFromText("We raised $50,000,000 in funding."), null);
});

test("work model and country", () => {
  assert.equal(workModelOf("Remote", "", ""), "remote");
  assert.equal(workModelOf(null, "New York (Hybrid)", ""), "hybrid");
  assert.equal(countryOf("San Francisco, CA", null), "US");
  assert.equal(countryOf("London, UK", null), "UK");
  assert.equal(countryOf("Berlin, Germany", null), "other");
  assert.equal(countryOf("Remote", null), "unknown");
  assert.equal(countryOf("Toronto, Canada; Austin, TX", null), "US");
  assert.equal(countryOf("", "US"), "US");
});

test("UK places, postcodes and jobs in both countries", () => {
  assert.equal(countryOf("London", null), "UK");
  assert.equal(countryOf("Leeds, LS13 2BL", null), "UK");
  assert.equal(countryOf("Cambridge, England", null), "UK");
  assert.equal(countryOf("Cambridge, MA", null), "US");
  assert.equal(countryOf("Birmingham, AL", null), "US");
  assert.equal(countryOf("London, ON", null), "other");
  assert.equal(countryOf("New York, NY; London", null), "US_UK");
  assert.equal(countryOf("", "GB"), "UK");
  assert.equal(countryOf("Washington, NE38 7LZ", "GB"), "UK");
  assert.equal(countryOf("Berlin", null), "other");
});

test("UK visa wording", () => {
  const blocker = (text: string) => visaBlocker("Software Engineer", text, parseStatements(text))?.reason ?? null;
  assert.equal(blocker("Unfortunately this role is not eligible for sponsorship. You must already have the full right to work in the UK."), "no_sponsorship");
  assert.equal(blocker("We are unable to offer Skilled Worker visa sponsorship for this role."), "no_sponsorship");
  assert.equal(blocker("Candidates must be eligible for SC clearance."), "clearance");
  assert.equal(blocker("Must be a British citizen."), "citizenship");
  // Saying the job is in the UK and asking for the right to work there is not a refusal to sponsor.
  assert.equal(blocker("You must have the right to work in the UK."), null);
  assert.equal(parseStatements("Applications from job seekers who require current Skilled worker sponsorship to work in the UK are welcome.").sponsorship, "yes");
  assert.equal(parseStatements("Skilled Worker visa sponsorship is available for this role.").sponsorship, "yes");
});

test("pay in pounds", () => {
  assert.deepEqual(payFromText("£45,000 - £55,000 per annum"), { min: 45000, max: 55000, currency: "GBP", period: "year" });
  assert.deepEqual(payFromText("£60k–£80k"), { min: 60000, max: 80000, currency: "GBP", period: "year" });
  assert.deepEqual(payFromText("£12.60 - £14.20 per hour"), { min: 12.6, max: 14.2, currency: "GBP", period: "hour" });
});

test("posting HTML is reduced to plain structure", () => {
  const html = '<div onclick="x()"><p style="color:red">Hello <a href="http://evil">link</a></p><script>alert(1)</script><ul><li>One</li></ul></div>';
  const safe = sanitizeHtml(html);
  assert.ok(!/script|onclick|href|style/i.test(safe));
  assert.ok(safe.includes("<li>One</li>"));
  // Greenhouse sends its HTML entity-encoded.
  assert.ok(sanitizeHtml("&lt;p&gt;Hi&lt;/p&gt;").includes("<p>Hi</p>"));
  assert.equal(htmlToText("<p>A &amp; B</p><ul><li>C</li></ul>"), "A & B\n\n• C");
});

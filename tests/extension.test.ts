// The extension's form engine, the parts that need no page: what a question asks, and which option answers it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

type Field = { kind: string; key: string; visa: boolean };
type Engine = { recordKey(key: string, label: string, value: string): string; choose(f: { visa: boolean }, options: string[], want: string): number; saysSubmitted(text: string): boolean;
  answerBook(a: Array<{ key: string; value: string }>): { find(f: Field): { value: string } | null }; keyFor(label: string, el: null): string; pick(options: string[], want: string): number; FORBIDDEN: RegExp; DEMOGRAPHIC: RegExp };
const sandbox: { JobhuntEngine?: Engine; globalThis?: unknown } = {};
sandbox.globalThis = sandbox;
vm.runInNewContext(readFileSync("extension/engine.js", "utf8"), sandbox as never);
const E = sandbox.JobhuntEngine!;

test("standard questions are recognised", () => {
  const cases: Record<string, string> = {
    "First Name": "first_name", "Last name *": "last_name", "Preferred First Name": "preferred_name", "Email": "email", "Phone": "phone",
    "LinkedIn Profile": "linkedin", "Full name": "full_name", "Please confirm your City and State": "city",
    "Will you now or in the future require Visa sponsorship (e.g., H-1B, TN)?": "needs_sponsorship",
    "Are you legally authorized to work in the U.S.?": "work_authorized", "Desired Salary or Hourly Rate": "salary", "What country are you based in?": "country",
  };
  for (const [label, key] of Object.entries(cases)) assert.equal(E.keyFor(label, null), key, label);
});

test("a long question that only mentions a standard word is its own question", () => {
  for (const label of [
    "Do you have a Bachelor of Pharmacy (B.S. Pharmacy) or Doctor of Pharmacy degree?",
    "Are you able to work a hybrid schedule at least 3 days per week in our New York City location?",
    "Do you have a disability or chronic condition that affects a major life activity in your discipline?",
  ]) assert.ok(E.keyFor(label, null).startsWith("q:"), label);
});

test("the right option is picked", () => {
  assert.equal(E.pick(["Select...", "Yes", "No"], "Yes"), 1);
  assert.equal(E.pick(["Yes, I am authorized to work", "No, I am not"], "No"), 1);
  assert.equal(E.pick(["Canada", "United States", "United Kingdom"], "United States"), 1);
  assert.equal(E.pick(["Bachelor's Degree", "Master's Degree"], "Masters degree"), 1);
  assert.equal(E.pick(["Red", "Green"], "Blue"), -1);
});

test("passwords, ID numbers and card details are never touched; demographic questions are marked", () => {
  for (const label of ["Password", "Social Security Number", "Date of birth", "Credit card number", "Driver's license"]) assert.ok(E.FORBIDDEN.test(label), label);
  for (const label of ["Gender", "Race / Ethnicity", "Veteran Status", "Do you have a disability?"]) assert.ok(E.DEMOGRAPHIC.test(label), label);
  assert.ok(!E.FORBIDDEN.test("First name") && !E.DEMOGRAPHIC.test("First name"));
});

test("a visa question is answered only when it is the plain US one", () => {
  for (const label of ["Will you now or in the future require sponsorship for employment visa status (e.g. H-1B)?", "Do you require visa sponsorship?"]) assert.equal(E.keyFor(label, null), "needs_sponsorship", label);
  for (const label of ["Are you legally authorized to work in the United States?", "Are you currently eligible to work in the US?"]) assert.equal(E.keyFor(label, null), "work_authorized", label);
  // Each of these used to take the saved Yes, and each time it was the wrong answer.
  for (const label of [
    "Are you authorized to work in the US without sponsorship?", "I will not require sponsorship", "Are you authorized to work in Canada?",
    "Are you authorized to work in the United States for any employer?", "Are you authorized to work in the US? Will you require sponsorship?",
    "Do you currently require sponsorship?", "If yes, what type of sponsorship will you require?", "Are you a U.S. citizen or permanent resident?",
    "Country of citizenship", "Are you authorized to work in the country where this job is located?",
  ]) assert.ok(E.keyFor(label, null).startsWith("q:"), label);
});

test("a visa question takes only the saved words, never a near match", () => {
  const visa = { visa: true };
  assert.equal(E.choose(visa, ["Select...", "Yes", "No"], "Yes"), 1);
  assert.equal(E.choose(visa, ["Yes, I am a U.S. citizen or permanent resident", "Yes, on a visa", "No"], "Yes"), -1);
  const canada = E.keyFor("Are you authorized to work in Canada on a full time basis?", null);
  const book = E.answerBook([{ key: canada, value: "No" }, { key: "work_authorized", value: "I will require sponsorship" }]);
  const ask = (label: string) => book.find({ kind: "select", key: E.keyFor(label, null), visa: true });
  assert.equal(ask("Are you authorized to work in Canada on a full time basis?")?.value, "No");
  assert.equal(ask("Are you authorized to work in India on a full time basis?"), null);
  assert.equal(ask("Are you authorized to work in the United States?"), null);
});

test("a visa answer in a form's own words is not kept as the general answer", () => {
  assert.equal(E.recordKey("work_authorized", "Are you authorized to work in the US?", "Yes"), "work_authorized");
  assert.ok(E.recordKey("work_authorized", "Are you authorized to work in the US?", "Yes, as a citizen").startsWith("q:"));
  assert.equal(E.recordKey("email", "Email", "a@b.co"), "email");
});

test("a confirmation page is told from an application page", () => {
  assert.ok(E.saysSubmitted("Thank you for applying! We will be in touch."));
  assert.ok(E.saysSubmitted("Your application has been submitted."));
  assert.ok(!E.saysSubmitted("Submit your application. Thank you for considering us."));
});

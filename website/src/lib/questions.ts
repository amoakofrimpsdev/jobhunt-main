// What the extension does with these questions; tests/site.test.ts checks each one against the extension itself.
export const QUESTIONS: { ask: string; key: string | null; fill?: string; why?: string }[] = [
  { ask: "Email", key: "email", fill: "jordan@example.com" },
  { ask: "Are you legally authorized to work in the United States?", key: "work_authorized", fill: "Yes" },
  { ask: "Will you now or in the future require visa sponsorship?", key: "needs_sponsorship", fill: "Yes" },
  { ask: "Are you authorized to work in the US without sponsorship?", key: null, why: "A saved Yes would be wrong here." },
  { ask: "Are you authorized to work in Canada?", key: null, why: "It only knows about the US." },
];

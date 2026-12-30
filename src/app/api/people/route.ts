import { addContact, dueContacts, peopleFor, removeContact, setContactDone } from "@/lib/contacts";

const KINDS = ["known", "school", "coworker", "peer", "manager", "recruiter"];
const missing = () => Response.json({ error: "That job is not in the database." }, { status: 404 });

/** ?jobId=: who to write to about a job, and who was written to. Without it: who is due a second message. */
export async function GET(request: Request) {
  const jobId = new URL(request.url).searchParams.get("jobId");
  if (!jobId) return Response.json({ due: dueContacts() });
  const people = peopleFor(jobId);
  return people ? Response.json(people) : missing();
}

/** { jobId, kind, name } notes a message sent; { id, done } settles one or brings it back. */
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as { jobId?: unknown; kind?: unknown; name?: unknown; id?: unknown; done?: unknown };
  if (typeof b.id === "string") {
    setContactDone(b.id, b.done !== false);
    return Response.json({ ok: true });
  }
  if (typeof b.jobId !== "string" || !KINDS.includes(b.kind as string)) return Response.json({ error: "jobId and kind are required." }, { status: 400 });
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 120) : "";
  return addContact(b.jobId, b.kind as string, name) ? Response.json(peopleFor(b.jobId)) : missing();
}

export async function DELETE(request: Request) {
  removeContact(new URL(request.url).searchParams.get("id") ?? "");
  return Response.json({ ok: true });
}

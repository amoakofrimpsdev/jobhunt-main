import { allowed, body, fail, sameOrigin, str } from "@/lib/http";
import { storeReady } from "@/lib/store";
import { deleteThread, getThread, MAX_TEXT, reply, type Message, type Thread } from "@/lib/threads";

type Ctx = { params: Promise<{ id: string }> };
export type PublicThread = { thread: Pick<Thread, "id" | "kind" | "status" | "updated" | "lastFrom" | "preview">; messages: Message[] };

export async function GET(_: Request, { params }: Ctx) {
  if (!storeReady()) return fail(503, "Messages are not switched on yet.");
  const found = await getThread((await params).id);
  if (!found) return fail(404, "There is no such conversation.");
  const { id, kind, status, updated, lastFrom, preview } = found.thread;
  return Response.json({ thread: { id, kind, status, updated, lastFrom, preview }, messages: found.messages } satisfies PublicThread, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return fail(403, "Send this from the site's own page.");
  if (!storeReady()) return fail(503, "Messages are not switched on yet.");
  const text = str((await body(req)).text, MAX_TEXT);
  if (!text) return fail(400, "Write a few words first.");
  if (!(await allowed(req, "reply", 30, 3600))) return fail(429, "That is a lot of messages in an hour. Please try again a little later.");
  const r = await reply((await params).id, "user", text);
  if (r === "missing") return fail(404, "There is no such conversation.");
  if (r === "full") return fail(409, "This conversation is full. Please start a new one.");
  return Response.json({ ok: true });
}

/** The person who wrote it can take the whole conversation back. */
export async function DELETE(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return fail(403, "Send this from the site's own page.");
  const { id } = await params;
  if (!storeReady() || !(await getThread(id))) return fail(404, "There is no such conversation.");
  await deleteThread(id);
  return Response.json({ ok: true });
}

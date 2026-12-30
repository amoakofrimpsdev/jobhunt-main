import { isAdmin } from "@/lib/auth";
import { body, fail, sameOrigin, str } from "@/lib/http";
import { deleteThread, MAX_TEXT, reply, setStatus, STATUSES, type Status } from "@/lib/threads";

type Ctx = { params: Promise<{ id: string }> };

/** { text } answers, { status } moves the conversation; both at once is fine. */
export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req) || !(await isAdmin())) return fail(401, "Sign in again.");
  const { id } = await params;
  const b = await body(req);
  const text = str(b.text, MAX_TEXT);
  if (b.status !== undefined && !Object.hasOwn(STATUSES, String(b.status))) return fail(400, "No such status.");
  if (!text && b.status === undefined) return fail(400, "Write a few words first.");
  if (text) {
    const r = await reply(id, "admin", text);
    if (r !== "ok") return r === "missing" ? fail(404, "There is no such conversation.") : fail(409, "This conversation is full.");
  }
  if (b.status !== undefined && !(await setStatus(id, b.status as Status))) return fail(404, "There is no such conversation.");
  return Response.json({ ok: true });
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (!sameOrigin(req) || !(await isAdmin())) return fail(401, "Sign in again.");
  await deleteThread((await params).id);
  return Response.json({ ok: true });
}

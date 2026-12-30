import { allowed, body, fail, sameOrigin, str } from "@/lib/http";
import { storeReady } from "@/lib/store";
import { createThread, KINDS, MAX_TEXT, type Kind } from "@/lib/threads";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "Send this from the site's own page.");
  if (!storeReady()) return fail(503, "Messages are not switched on yet. Please open an issue on GitHub instead.");
  const b = await body(req);
  const text = str(b.text, MAX_TEXT), email = str(b.email, 200), name = str(b.name, 80).replace(/\s+/g, " ");
  // A field people cannot see. Whatever fills it in is told all is well.
  if (str(b.website, 10)) return Response.json({ id: null });
  if (!Object.hasOwn(KINDS, String(b.kind))) return fail(400, "Pick what this is about.");
  if (text.length < 3) return fail(400, "Write a few words first.");
  if (email && !/^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[^\s@<>"',;:?&]+$/.test(email)) return fail(400, "That email address looks incomplete.");
  try {
    if (!(await allowed(req, "thread", 5, 3600))) return fail(429, "That is a lot of messages in an hour. Please try again a little later.");
    return Response.json({ id: await createThread({ kind: b.kind as Kind, text, name, email }) });
  } catch (e) {
    console.error(e);
    return fail(502, "Your message was not saved. Please try again.");
  }
}

import { isAdmin } from "@/lib/auth";
import { allowed, body, sameOrigin } from "@/lib/http";
import { count, EVENTS, optedOut } from "@/lib/stats";
import { storeReady } from "@/lib/store";

/** { event, path, ref }: one page view or step, counted without a cookie. The owner's own visits are left out. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  const b = await body(req);
  const event = EVENTS.find((e) => e === b.event);
  if (!event || !sameOrigin(req) || !storeReady() || optedOut(req) || (await isAdmin())) return done;
  try {
    if (await allowed(req, "event", 120, 3600)) await count(req, event, b);
  } catch (e) {
    console.error("Counting failed:", e);
  }
  return done;
}

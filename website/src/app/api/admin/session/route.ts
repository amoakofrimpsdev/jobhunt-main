import { cookies } from "next/headers";
import { adminReady, COOKIE, newSession, passwordOk, SESSION_SECONDS } from "@/lib/auth";
import { allowed, body, fail, sameOrigin } from "@/lib/http";
import { storeReady } from "@/lib/store";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "Send this from the site's own page.");
  if (!adminReady() || !storeReady()) return fail(503, "The admin page is not set up yet.");
  if (!(await allowed(req, "signin", 8, 900))) return fail(429, "Too many tries. Wait fifteen minutes.");
  const { password } = await body(req);
  if (typeof password !== "string" || !passwordOk(password)) return fail(401, "That is not the password.");
  (await cookies()).set(COOKIE, newSession(), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_SECONDS });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return fail(403, "Send this from the site's own page.");
  (await cookies()).delete(COOKIE);
  return Response.json({ ok: true });
}

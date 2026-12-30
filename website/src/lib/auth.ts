// One person signs in to /admin, with the password in ADMIN_PASSWORD. The cookie is an expiry date signed with a key
// made from that password, so changing the password signs everyone out and there is no session to store.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const COOKIE = "jobhunt-admin";
export const SESSION_SECONDS = 7 * 86_400;
const MIN_LENGTH = 12;

export const adminReady = () => (process.env.ADMIN_PASSWORD ?? "").length >= MIN_LENGTH;
const digest = (s: string) => createHash("sha256").update(s).digest();
const sign = (exp: string) => createHmac("sha256", digest(`jobhunt-admin|${process.env.ADMIN_PASSWORD}`)).update(exp).digest("base64url");

export const passwordOk = (given: string) => adminReady() && timingSafeEqual(digest(given), digest(process.env.ADMIN_PASSWORD!));

export function newSession(now = Date.now()): string {
  const exp = String(now + SESSION_SECONDS * 1000);
  return `${exp}.${sign(exp)}`;
}

export function sessionOk(value: string | undefined, now = Date.now()): boolean {
  const [exp, sig] = (value ?? "").split(".");
  return adminReady() && Boolean(exp && sig) && timingSafeEqual(digest(sig), digest(sign(exp))) && Number(exp) > now;
}

export const isAdmin = async () => sessionOk((await cookies()).get(COOKIE)?.value);

/** For admin pages: anyone not signed in is sent to the sign-in form. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin");
}

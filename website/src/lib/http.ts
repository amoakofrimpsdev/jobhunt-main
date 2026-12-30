import { createHash } from "node:crypto";
import { redis } from "./store";

export const fail = (status: number, error: string) => Response.json({ error }, { status });
export const today = () => new Date().toISOString().slice(0, 10);

/** Whether a change was sent by this site's own page, not by another website open in the same browser. */
export function sameOrigin(req: Request): boolean {
  try {
    return new URL(req.headers.get("origin") ?? "").host === req.headers.get("host");
  } catch {
    return false;
  }
}

/** A number for this visitor that is good for one day: the address itself is never stored, and tomorrow's differs. */
export function visitorOf(req: Request): string {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const secret = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "dev";
  return createHash("sha256").update([today(), secret, ip, req.headers.get("user-agent") ?? ""].join("|")).digest("base64url").slice(0, 22);
}

/** The same, by address alone, so that changing the browser's name does not get around a limit. */
export async function allowed(req: Request, what: string, max: number, seconds: number): Promise<boolean> {
  const who = visitorOf(new Request("http://x", { headers: { "x-real-ip": req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local" } }));
  const key = `limit:${what}:${who}:${Math.floor(Date.now() / 1000 / seconds)}`;
  const [n] = await redis(["INCR", key], ["EXPIRE", key, seconds]);
  return Number(n) <= max;
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > 20_000) return {};
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");

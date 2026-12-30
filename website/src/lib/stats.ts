// Counts, and nothing about a person: one Redis hash per day (UTC) of "what: how many", and a day's visitors as a
// HyperLogLog, which can say how many there were but not who.
import { today, visitorOf } from "./http";
import { asHash, redis, storeReady } from "./store";

const PAGES = ["/", "/feedback", "/privacy"];
export const EVENTS = ["view", "reader", "download_seen"] as const;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget|python|monitor/i;

export const optedOut = (req: Request) => req.headers.get("dnt") === "1" || req.headers.get("sec-gpc") === "1";
const deviceOf = (ua: string) => (/ipad|tablet/i.test(ua) ? "Tablet" : /mobi|iphone|android/i.test(ua) ? "Phone" : /mac os/i.test(ua) ? "Mac" : /windows/i.test(ua) ? "Windows" : /linux|cros/i.test(ua) ? "Linux" : "Other");

export function refererHost(raw: unknown, own: string): string {
  try {
    const host = new URL(String(raw)).hostname.replace(/^www\./, "").toLowerCase();
    return host && host !== own.replace(/:\d+$/, "").replace(/^www\./, "") && /^[a-z0-9.-]{3,60}$/.test(host) ? host : "";
  } catch {
    return "";
  }
}

/** Adds one event to today's counts. Never throws: a page or a download must not fail because counting did. */
export async function count(req: Request, event: string, extra: { path?: unknown; ref?: unknown } = {}): Promise<void> {
  const ua = req.headers.get("user-agent") ?? "";
  if (!storeReady() || optedOut(req) || !ua || BOT.test(ua)) return;
  const day = `day:${today()}`;
  const fields = [event];
  if (event === "view") {
    if (!PAGES.includes(String(extra.path))) return;
    const country = req.headers.get("x-vercel-ip-country") ?? "";
    const ref = refererHost(extra.ref, req.headers.get("host") ?? "");
    fields.push(`page:${extra.path}`, `device:${deviceOf(ua)}`);
    if (/^[A-Z]{2}$/.test(country)) fields.push(`country:${country}`);
    if (ref) fields.push(`from:${ref}`);
  }
  try {
    await redis(...fields.map((f) => ["HINCRBY", day, f, 1] as [string, string, string, number]), ["PFADD", `visitors:${today()}`, visitorOf(req)]);
  } catch (e) {
    console.error("Counting failed:", e);
  }
}

export type Day = { date: string; visitors: number; views: number; downloads: number };
export type Report = { days: Day[]; totals: Record<string, number>; visitors: number; downloads: number; groups: Record<"from" | "country" | "device" | "page" | "download", [string, number][]> };

export async function report(days: number): Promise<Report> {
  const dates = Array.from({ length: days }, (_, i) => new Date(Date.now() - (days - 1 - i) * 864e5).toISOString().slice(0, 10));
  const res = await redis(...dates.flatMap((d) => [["HGETALL", `day:${d}`], ["PFCOUNT", `visitors:${d}`]] as [string, string][]));
  const totals: Record<string, number> = {};
  const out = dates.map((date, i) => {
    const h = asHash(res[i * 2]) ?? {};
    let downloads = 0;
    for (const [k, v] of Object.entries(h)) {
      totals[k] = (totals[k] ?? 0) + Number(v);
      if (k.startsWith("download:")) downloads += Number(v);
    }
    return { date, visitors: Number(res[i * 2 + 1]), views: Number(h.view ?? 0), downloads };
  });
  const group = (name: string) => Object.entries(totals).filter(([k]) => k.startsWith(`${name}:`)).map(([k, v]) => [k.slice(name.length + 1), v] as [string, number]).sort((a, b) => b[1] - a[1]);
  const sum = (f: (d: Day) => number) => out.reduce((n, d) => n + f(d), 0);
  return { days: out, totals, visitors: sum((d) => d.visitors), downloads: sum((d) => d.downloads), groups: { from: group("from"), country: group("country"), device: group("device"), page: group("page"), download: group("download") } };
}

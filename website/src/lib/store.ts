// The site's only storage: Redis over HTTP (Upstash, connected in Vercel's Storage tab). In development and tests,
// with no store configured, the same few commands run against memory.
type Cmd = [string, ...(string | number)[]];

const url = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const storeReady = () => Boolean(url() && token()) || process.env.NODE_ENV !== "production";

/** Runs commands in order and returns their results. Throws when the store cannot be reached or refuses one. */
export async function redis(...cmds: Cmd[]): Promise<unknown[]> {
  if (!url() || !token()) {
    if (process.env.NODE_ENV === "production") throw new Error("No store is connected.");
    return cmds.map(memory);
  }
  const res = await fetch(`${url()}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${token()}` }, body: JSON.stringify(cmds), cache: "no-store" });
  if (!res.ok) throw new Error(`The store answered ${res.status}.`);
  return ((await res.json()) as { result?: unknown; error?: string }[]).map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

/** HGETALL's flat [field, value, …] as an object; null when the key does not exist. */
export function asHash(r: unknown): Record<string, string> | null {
  const flat = r as string[];
  if (!flat?.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < flat.length; i += 2) out[flat[i]] = String(flat[i + 1]);
  return out;
}

const mem = ((globalThis as { __mem?: Map<string, unknown> }).__mem ??= new Map());

// shortcut: only the commands this site sends, and EXPIRE does nothing; a real Redis if development ever needs more.
function memory([name, k, ...a]: Cmd): unknown {
  const key = String(k);
  const get = <T>(make: () => T): T => { if (!mem.has(key)) mem.set(key, make()); return mem.get(key) as T; };
  const hash = () => get(() => new Map<string, string>());
  const zset = () => get(() => new Map<string, number>());
  switch (name) {
    case "INCR": { const n = Number(mem.get(key) ?? 0) + 1; mem.set(key, n); return n; }
    case "EXPIRE": return 1;
    case "HINCRBY": { const n = Number(hash().get(String(a[0])) ?? 0) + Number(a[1]); hash().set(String(a[0]), String(n)); return n; }
    case "HSET": for (let i = 0; i < a.length; i += 2) hash().set(String(a[i]), String(a[i + 1])); return a.length / 2;
    case "HGETALL": return mem.has(key) ? [...hash()].flat() : [];
    case "PFADD": { const s = get(() => new Set<string>()); const had = s.size; s.add(String(a[0])); return s.size > had ? 1 : 0; }
    case "PFCOUNT": return (mem.get(key) as Set<string> | undefined)?.size ?? 0;
    case "RPUSH": return get(() => [] as string[]).push(...a.map(String));
    case "LRANGE": return [...((mem.get(key) as string[]) ?? [])];
    case "LLEN": return ((mem.get(key) as string[]) ?? []).length;
    case "ZADD": zset().set(String(a[1]), Number(a[0])); return 1;
    case "ZREM": return zset().delete(String(a[0])) ? 1 : 0;
    case "ZREVRANGE": return [...zset()].sort((x, y) => y[1] - x[1]).slice(Number(a[0]), Number(a[1]) + 1).map((x) => x[0]);
    case "DEL": return mem.delete(key) ? 1 : 0;
    default: throw new Error(`Not in the memory store: ${name}`);
  }
}

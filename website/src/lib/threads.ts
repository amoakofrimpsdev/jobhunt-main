// Conversations with the people who write in. There are no accounts: a conversation's id is 128 random bits, and
// whoever has its link can read and answer it.
import { randomBytes } from "node:crypto";
import { asHash, redis } from "./store";

export const KINDS = { idea: "Idea", bug: "Something broke", question: "Question", praise: "Kind words" } as const;
export const STATUSES = { open: "Open", planned: "Planned", shipped: "Shipped", closed: "Closed" } as const;
export type Kind = keyof typeof KINDS;
export type Status = keyof typeof STATUSES;
export type Message = { from: "user" | "admin"; text: string; at: number };
export type Thread = { id: string; kind: Kind; status: Status; name: string; email: string; created: number; updated: number; lastFrom: "user" | "admin"; firstReply: number; preview: string };

export const MAX_TEXT = 4000;
const MAX_MESSAGES = 200;
export const validId = (id: string) => /^[A-Za-z0-9_-]{22}$/.test(id);
export const waiting = (t: Thread) => t.lastFrom === "user" && t.status !== "closed";

const fromHash = (id: string, h: Record<string, string>): Thread => ({
  id, kind: h.kind as Kind, status: h.status as Status, name: h.name ?? "", email: h.email ?? "", created: Number(h.created), updated: Number(h.updated),
  lastFrom: h.lastFrom as "user" | "admin", firstReply: Number(h.firstReply ?? 0), preview: h.preview ?? "",
});

export async function createThread(t: { kind: Kind; text: string; name: string; email: string }): Promise<string> {
  const id = randomBytes(16).toString("base64url");
  const at = Date.now();
  await redis(
    ["HSET", `thread:${id}`, "kind", t.kind, "status", "open", "name", t.name, "email", t.email, "created", at, "updated", at, "lastFrom", "user", "preview", t.text.slice(0, 140)],
    ["RPUSH", `messages:${id}`, JSON.stringify({ from: "user", text: t.text, at } satisfies Message)],
    ["ZADD", "threads", at, id],
  );
  return id;
}

export async function getThread(id: string): Promise<{ thread: Thread; messages: Message[] } | null> {
  if (!validId(id)) return null;
  const [h, list] = await redis(["HGETALL", `thread:${id}`], ["LRANGE", `messages:${id}`, 0, -1]);
  const hash = asHash(h);
  return hash ? { thread: fromHash(id, hash), messages: (list as unknown[]).map((m) => (typeof m === "string" ? JSON.parse(m) : m) as Message) } : null;
}

/** Adds a message. A user writing again reopens a closed conversation. */
export async function reply(id: string, from: "user" | "admin", text: string): Promise<"ok" | "missing" | "full"> {
  const found = await getThread(id);
  if (!found) return "missing";
  if (found.messages.length >= MAX_MESSAGES) return "full";
  const at = Date.now();
  const more: string[] = [];
  if (from === "user" && found.thread.status === "closed") more.push("status", "open");
  if (from === "admin" && !found.thread.firstReply) more.push("firstReply", String(at));
  await redis(
    ["RPUSH", `messages:${id}`, JSON.stringify({ from, text, at } satisfies Message)],
    ["HSET", `thread:${id}`, "updated", at, "lastFrom", from, "preview", text.slice(0, 140), ...more],
    ["ZADD", "threads", at, id],
  );
  return "ok";
}

export async function setStatus(id: string, status: Status): Promise<boolean> {
  if (!(await getThread(id))) return false;
  await redis(["HSET", `thread:${id}`, "status", status]);
  return true;
}

export async function deleteThread(id: string): Promise<void> {
  await redis(["DEL", `thread:${id}`], ["DEL", `messages:${id}`], ["ZREM", "threads", id]);
}

/** shortcut: the newest 300 conversations, add paging when there are more. */
export async function listThreads(): Promise<Thread[]> {
  const [ids] = (await redis(["ZREVRANGE", "threads", 0, 299])) as [string[]];
  if (!ids.length) return [];
  const rows = await redis(...ids.map((id) => ["HGETALL", `thread:${id}`] as [string, string]));
  return rows.flatMap((r, i) => { const h = asHash(r); return h ? [fromHash(ids[i], h)] : []; });
}

// The conversations started in this browser, so the way back to them is not lost with the tab.
const KEY = "jobhunt-conversations";
export type Mine = { id: string; seen: number };

export function mine(): Mine[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x?.id === "string") : [];
  } catch {
    return [];
  }
}
const save = (list: Mine[]) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20))); } catch { /* storage is off: the link still works */ } };
export const remember = (id: string) => save([{ id, seen: Date.now() }, ...mine().filter((m) => m.id !== id)]);
export const forget = (id: string) => save(mine().filter((m) => m.id !== id));

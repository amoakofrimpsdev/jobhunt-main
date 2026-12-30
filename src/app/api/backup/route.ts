import { listBackups, makeBackup, restoreBackup } from "@/lib/backup";
import { rescore } from "@/lib/ingest";

export async function GET() {
  return Response.json({ backups: listBackups() });
}

/** { restore: name } puts a backup back; anything else makes one now. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { restore?: unknown };
  try {
    if (typeof body.restore === "string") {
      restoreBackup(body.restore);
      // The profile may be another one now.
      void rescore(true).catch(() => undefined);
    } else makeBackup();
    return Response.json({ backups: listBackups() });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}

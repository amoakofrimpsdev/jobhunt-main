import { after } from "next/server";
import { isAdmin } from "@/lib/auth";
import { downloads, PLATFORMS, REPO } from "@/lib/releases";
import { count } from "@/lib/stats";

/** Counts the download, then sends the browser to the file on GitHub. */
export async function GET(req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  const p = PLATFORMS.find((x) => x === platform);
  if (!p) return new Response("Not found", { status: 404 });
  const file = (await downloads())[p];
  const own = await isAdmin();
  if (file && !own) after(() => count(req, `download:${p}`));
  return new Response(null, { status: 302, headers: { Location: file?.url ?? `${REPO}/releases`, "Cache-Control": "no-store" } });
}

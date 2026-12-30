import { refreshStatus } from "@/lib/ingest";
import { getProfile, openJobsByBoard, profileReady } from "@/lib/store";
import { skipToday, todayJobs } from "@/lib/today";

function answer() {
  const profile = getProfile();
  let openJobs = 0;
  for (const n of openJobsByBoard().values()) openJobs += n;
  return Response.json({ jobs: todayJobs(), openJobs, refresh: refreshStatus(), profile: { ready: profileReady(profile), name: profile.name, needsSponsorship: profile.needsSponsorship } });
}

export async function GET() {
  return answer();
}

/** { jobId, skip }: takes a job off the list, or puts it back. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { jobId?: unknown; skip?: unknown };
  if (typeof body.jobId !== "string" || !body.jobId) return Response.json({ error: "jobId is required." }, { status: 400 });
  skipToday(body.jobId, body.skip !== false);
  return answer();
}

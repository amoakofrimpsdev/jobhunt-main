// What there is to download, read from the project's GitHub releases: publishing a release updates the site.
export const REPO = "https://github.com/amoakofrimpsdev/jobhunt-main";
const API = "https://api.github.com/repos/amoakofrimpsdev/jobhunt-main/releases?per_page=30";

const FILES = { mac: /\.dmg$/i, windows: /windows.*\.(?:zip|exe|msi)$/i, extension: /extension.*\.zip$/i };
export type Platform = keyof typeof FILES;
export const PLATFORMS = Object.keys(FILES) as Platform[];
export type File = { url: string; version: string; size: number; date: string; sha256: string };
type Release = { tag_name: string; draft: boolean; prerelease: boolean; published_at: string; assets: { name: string; size: number; download_count: number; browser_download_url: string; digest?: string | null }[] };

async function releases(): Promise<Release[]> {
  try {
    const res = await fetch(API, { headers: { Accept: "application/vnd.github+json" }, next: { revalidate: 600 } });
    return res.ok ? ((await res.json()) as Release[]).filter((r) => !r.draft && !r.prerelease) : [];
  } catch {
    return [];
  }
}

/** The newest file for each platform: a release that skips Windows leaves the last Windows build on offer. */
export function newest(list: Release[]): Partial<Record<Platform, File>> {
  const out: Partial<Record<Platform, File>> = {};
  for (const r of [...list].sort((a, b) => b.published_at.localeCompare(a.published_at)))
    for (const p of PLATFORMS) {
      const a = r.assets.find((x) => FILES[p].test(x.name) && x.browser_download_url.startsWith(`${REPO}/releases/download/`));
      if (a && !out[p]) out[p] = { url: a.browser_download_url, version: /\d+\.\d+\.\d+/.exec(a.name)?.[0] ?? r.tag_name.replace(/^v/, ""), size: a.size, date: r.published_at, sha256: a.digest?.replace("sha256:", "") ?? "" };
    }
  return out;
}

export const downloads = async () => newest(await releases());

/** GitHub's own count of every file fetched, which includes downloads that never touched this site. */
export async function githubCounts() {
  return (await releases()).flatMap((r) => r.assets.map((a) => ({ release: r.tag_name, name: a.name, count: a.download_count })));
}

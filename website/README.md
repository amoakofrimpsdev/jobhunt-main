# Jobhunt's website

The landing page, the feedback conversations and the admin page at https://jobhunt-main-tau.vercel.app. It is its own small Next.js app; the desktop build does not include it.

```bash
cd website
npm install
npm run dev     # messages and counts are kept in memory until you stop it
npm test
```

To try `/admin` locally, put `ADMIN_PASSWORD=` and twelve or more characters in `website/.env.development.local`.

## Putting it live (Vercel, once)

1. **Settings → Build and Deployment → Root Directory**: `website`. Leave "Include files outside the root directory" on: the build copies the app's own posting reader from `../src/lib/parse`.
2. **Storage → Upstash → Redis**: create a store and connect it to the project. This sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. **Settings → Environment Variables**: add `ADMIN_PASSWORD`, twelve characters or more.
4. Redeploy. `/admin` says what is missing if a step was skipped.

## How it works

- **Downloads** come from this repository's GitHub releases, read every ten minutes. Each platform gets its newest file, so publishing a release updates the site.
- **Numbers** are daily totals with no cookie and no stored address (`src/lib/stats.ts`). `/privacy` tells visitors what is counted: change both together.
- **Messages** have no accounts. A conversation's link is its key. The site sends no email: in `/admin`, "Email them the answer" opens your own mail app.
- **The dots** on the first screen are 1,282,843 points drawn by the graphics card (`src/components/shaders.ts`). The counts are in `src/lib/funnel.ts`, with the date they were taken.
- `tests/site.test.ts` checks the page's examples against the app's real posting reader and the real extension.

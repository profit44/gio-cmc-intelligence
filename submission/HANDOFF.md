# Handoff

State as of 2026-12-02, about 21:20 WIB.

## Where things are
- Repo (public): https://github.com/profit44/gio-cmc-intelligence (branch `main`)
- Live: https://gio-cmc-intelligence.vercel.app (Vercel team `profit44`, project `gio-cmc-intelligence`, production). `/api/health` is `"mode":"key"`. Market data is `live-key` for the Basic endpoints. Trending is labelled `derived` because the current plan returns 403/1006 on Startup endpoints.
- Video (direct mp4, use this in DoraHacks): https://gio-cmc-intelligence.vercel.app/GIO_CMC_DEMO.mp4
- Same file on GitHub release `v1.0-demo`
- Local working copy on the build box: `/workspace/gio-cmc-intel`; video pipeline `/workspace/gio-cmc-video` (`record.mjs` → `build.py`)
- ZIP: `/workspace/GIO_CMC_INTELLIGENCE.zip` (source + submission docs, no node_modules / .next / .env / test output)
- Keyed API proof: `submission/api-proof/key-2026-12-02T14-15-36Z/` (key redacted)

## The API key
- Lives only in the gitignored file `/workspace/gio-cmc-intel/.env.local` (there is no `web/` folder in this repo; Next.js reads `.env.local` at the app root) and as a **sensitive** Vercel env var `CMC_API_KEY` on Production and Preview.
- Never committed, never returned by `/api/health` or `/api/usage`, never present in the client bundle (verified).
- Do not print it in logs or chat.

## Run locally
```bash
npm install
# .env.local already contains CMC_API_KEY on this box (gitignored)
npm run dev               # http://localhost:3000, mode "key"
npm test && npm run typecheck && npm run security:scan
npm run build && npx next start -p 3210 & npm run test:e2e
```

Without a key, the same app runs in keyless mode.

## Deploying
Deployed through the Vercel API (file upload / redeploy), not Git. Latest production deployment with the key: `dpl_EFzwQYXydUiHhxMMZXA5kkEo5p3A`. To redeploy after source changes: connect the repo in Vercel (Settings → Git) or upload files again. Env vars persist across redeploys.

## Open items
See `USER_ACTIONS.md`. Still needed from the user: DoraHacks registration (also unlocks Startup/trending), the BUIDL, the X post, and the actual submission. Unverified: the DoraHacks form fields and per-track weightings (see `COMPETITION_RULES.md`).

## Do not
Commit `.env*`, paste the key anywhere public, or label snapshot or derived data as live.

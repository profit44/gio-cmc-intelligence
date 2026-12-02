# Handoff

State as of 2026-12-02, about 20:15 WIB.

## Where things are
- Repo (public): https://github.com/profit44/gio-cmc-intelligence (branch `main`)
- Live: https://gio-cmc-intelligence.vercel.app (Vercel team `profit44`, project `gio-cmc-intelligence`, production; no CMC key configured, so it runs keyless)
- Video (direct mp4, use this in DoraHacks): https://gio-cmc-intelligence.vercel.app/GIO_CMC_DEMO.mp4
- Same file on GitHub release `v1.0-demo`
- Local working copy on the build box: `/workspace/gio-cmc-intel`; video pipeline `/workspace/gio-cmc-video` (`record.mjs` → `build.py`)
- ZIP: `/workspace/GIO_CMC_INTELLIGENCE.zip` (source + submission docs, no node_modules / .next / .env / test output)

## Run locally
```bash
npm install
npm run dev               # keyless, http://localhost:3000
npm test && npm run typecheck && npm run security:scan
npm run build && npx next start -p 3210 & npm run test:e2e
```

## Deploying
Deployed through the Vercel API (file upload), not Git. To redeploy after changes: connect the repo in Vercel (Settings → Git) or run `vercel --prod` after `vercel login`. After adding `CMC_API_KEY`, redeploy so the functions pick it up.

## Open items
See `USER_ACTIONS.md`. Unverified: the DoraHacks form fields, per-track weightings, and whether keyless proof is accepted as API evidence (see `COMPETITION_RULES.md`).

## Do not
Commit `.env*`, paste the key anywhere public, or label snapshot data as live.

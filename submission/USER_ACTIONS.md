# What you (the user) still need to do

Steps 1, 3 and 4 are done: a CMC key is in the gitignored app-root `.env.local`, `CMC_API_KEY` is set as a sensitive Production and Preview env var on Vercel project `gio-cmc-intelligence`, production was redeployed, `/api/health` is `"mode":"key"`, and keyed API proof is in `submission/api-proof/key-2026-12-02T14-15-36Z/` (key redacted). I still have not created accounts, paid, posted to X, or submitted to DoraHacks.

| # | Action | Status | Why | How |
|---|---|---|---|---|
| 1 | Get a free CMC API key | **Done** | — | Keep the key private. Do not paste it into public issues, the repo, or chat again if you can avoid it |
| 2 | **Register on DoraHacks** for the hackathon with the **same email** as your CMC account | **Still needed** | Required to submit. Also needed to upgrade this key from Basic to the event's free Startup tier. With the current plan, trending returns 403/`1006` | https://dorahacks.io/hackathon/coinmarketcap-api-202611 → Register |
| 3 | Add the key to Vercel and redeploy | **Done** | Live site is in key mode | To rotate later: Vercel → team profit44 → project gio-cmc-intelligence → Settings → Environment Variables → `CMC_API_KEY` (Production + Preview, type Sensitive) → Redeploy |
| 4 | Capture keyed API proof | **Done** | See `submission/api-proof/key-2026-12-02T14-15-36Z/` | Re-run `npm run proof` after a Startup upgrade if you want a 200 on trending |
| 5 | **Create the BUIDL on DoraHacks** | Still needed | The actual submission | Paste from `submission/DORAHACKS_SUBMISSION.md`; pick track **AI Agents and Automation**; add the repo, live demo, and the video URL `https://gio-cmc-intelligence.vercel.app/GIO_CMC_DEMO.mp4`; fill in your name |
| 6 | **Post on X** with **#BuildwithCMC** | Still needed | Required by the rules; the post URL goes into the form | Use `submission/X_POST_DRAFT.md`; insert the BUIDL URL; post from your own account; paste the post URL into the DoraHacks form |
| 7 | **Submit before 9 Dec 2026 23:59 UTC** (= **10 Dec 2026 06:59 WIB**) | Still needed | Deadline | Re-check the live link and the video link in an incognito window first |
| 8 | Optional: connect the GitHub repo to Vercel | Optional | Auto-deploy on push | Vercel project → Settings → Git → Connect `profit44/gio-cmc-intelligence` |
| 9 | Optional: record your own voice | Optional | A human voiceover may present better than TTS | Script in `submission/DEMO_VIDEO_SCRIPT.md` |

Eligibility you confirm yourself: 18+, original work, your own key, team of 1–4.

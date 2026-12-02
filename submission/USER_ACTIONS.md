# What you (the user) still need to do

I did not create accounts, sign up, pay, post or submit anything. These steps need you personally.

| # | Action | Why | How |
|---|---|---|---|
| 1 | **Get a free CMC API key** | Proof with an authenticated key; removes the keyless rate limits on Vercel | Sign up at https://pro.coinmarketcap.com/signup with **your own** email. Copy the key from the dashboard. Never paste it into chat or commit it |
| 2 | **Register on DoraHacks** for the hackathon with the **same email** as your CMC account | Required to submit; gives free Startup tier (trending endpoint) during the event | https://dorahacks.io/hackathon/coinmarketcap-api-202611 → Register |
| 3 | **Add the key to Vercel** | Live site uses the Pro API instead of the shared keyless pool | Vercel → team profit44 → project gio-cmc-intelligence → Settings → Environment Variables → `CMC_API_KEY` = your key (Production, type Sensitive) → Deployments → Redeploy. Check `/api/health` shows `"mode":"key"` |
| 4 | **Capture keyed API proof** (recommended) | Stronger "visible evidence of a real API call" | Locally: `cp .env.example .env.local`, put your key in `.env.local`, run `npm run proof` (key is redacted in output), check `submission/api-proof/`, `npm run security:scan`, commit and push |
| 5 | **Create the BUIDL on DoraHacks** | The actual submission | Paste from `submission/DORAHACKS_SUBMISSION.md`; pick track **AI Agents and Automation**; add the repo, live demo and video links; fill in your name |
| 6 | **Post on X** with **#BuildwithCMC** | Required by the rules; the post URL goes into the form | Use `submission/X_POST_DRAFT.md`; insert the BUIDL URL; post from your own account; paste the post URL into the DoraHacks form |
| 7 | **Submit before 9 Dec 2026 23:59 UTC** (= **10 Dec 2026 06:59 WIB**) | Deadline | Re-check the live link and the video link in an incognito window first |
| 8 | Optional: connect the GitHub repo to Vercel | Auto-deploy on push | Vercel project → Settings → Git → Connect `profit44/gio-cmc-intelligence` |
| 9 | Optional: record your own voice | A human voiceover may present better than TTS | Script in `submission/DEMO_VIDEO_SCRIPT.md` |

Eligibility you confirm yourself: 18+, original work, your own key, team of 1–4.

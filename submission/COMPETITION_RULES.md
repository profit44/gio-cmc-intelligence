# Competition rules: verified summary

Source: https://coinmarketcap.com/api/resources/api-hackathon-2026-11/ (fetched with curl on 2026-12-02, about 19:10 WIB / 12:10 UTC).
Items marked **BELUM TERVERIFIKASI** (not yet verified) could not be confirmed from a page we could read.

## Event
- Name: **Build with CMC: API Hackathon, Round 2**
- Submission window: **18 Nov 2026 00:00 UTC to 9 Dec 2026 23:59 UTC** (10 Dec 2026 06:59 WIB)
- Judging: 10–25 Dec 2026. Winners announced: 30 Dec 2026.
- Submission platform: DoraHacks, https://dorahacks.io/hackathon/coinmarketcap-api-202611
- Prize pool: $10K. Top 3 also get one year of CMC API access (Professional / Growth / Startup). Top 10 get a plushie, Top 30 a keyboard.
- Every registered participant gets free **Startup**-tier API access for the event. Register on DoraHacks with the same email as the CMC account. Access reverts to Basic after submissions close.

## Tracks (pick one)
Four tracks. GIO CMC Intelligence is entered in **AI Agents and Automation**.

## Judging criteria
| Criterion | Weight |
|---|---|
| It works (functional, reliable demo) | 30% |
| Usefulness (solves a real problem) | 25% |
| Interesting use of the CMC API | 20% |
| Code quality and documentation | 15% |
| Presentation | 10% |

The page says per-track weightings are on a Tracks tab. **BELUM TERVERIFIKASI**: whether the weightings differ for the AI Agents track.

## Every submission must include
1. A public GitHub repository.
2. A working demo: a deployed link or a recording.
3. **An X post** that links the DoraHacks submission and the demo video and uses **#BuildwithCMC**. The post URL goes into the submission form (required).
4. The CMC endpoints used, named explicitly.
5. Visible evidence of a real API call (code plus response).
6. A short note on what the API made possible and where it got in the way.
7. One chosen track.

## Rules
- 18+, teams of 1–4.
- Original work built for the event.
- Use your own API key and **never commit keys**. Committed keys count against code quality.
- Multiple submissions are allowed; one prize per team.

## Not verified
- **BELUM TERVERIFIKASI**: the exact DoraHacks BUIDL form fields. The DoraHacks page is behind a CAPTCHA and we did not log in.
- **BELUM TERVERIFIKASI**: whether evidence captured from the **Keyless** Public API (official CMC endpoint, no key) counts as "evidence of a real API call". To be safe, the user should run `npm run proof` once with their own key (key is redacted in output) and commit the result.
- **BELUM TERVERIFIKASI**: the per-track weightings.

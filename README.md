# JaryqOff — Osh outage reports

**Live app:** https://final-exam-kalysbekov.vercel.app
**Repository:** https://github.com/qazsxwex/final-exam-kalysbekov

People in Osh report power, water and heating cuts in their district. The app shows which districts suffer most.

## My card

| | |
|---|---|
| Student | #8 Aidin Kalysbekov |
| Project | 3. JaryqOff (power, water, heating cuts) |
| Theme | Retro Terminal — black background, green accent, monospace |
| City / variant | Osh districts |
| Special rule | Show top 3 worst districts |

## Business rules (in my own words)

All rules are in `logic.js` (only functions, no page code).

1. **Validation** — district and type must be chosen. Hours must be a number. If hours are empty, not a number or below 0, the app shows an error and does **not** save the report.
2. **Status** — a report is **Urgent** (red) if the cut lasted **more than 4 hours**. A **Heating** cut is always Urgent, even 1 hour (winter!). Everything else is **Normal**. Exactly 4 hours of electricity = Normal.
3. **Total per district** — hours of all reports are added per district and the list is sorted from the worst (most hours) to the best.
4. **Special rule: top 3 worst** — the 3 districts with the most total hours are shown in a separate block (#1 red) and highlighted in the table.

### Rule tests
| Input | Expected |
|---|---|
| Electricity, 4 h | Normal |
| Electricity, 4.5 h | Urgent |
| Water, 5 h | Urgent |
| Heating, 1 h | Urgent |
| hours = -1 | Error, not saved |
| hours empty | Error, not saved |

## Tech
- HTML + CSS + vanilla JS, no build step (deployed on Vercel, root folder, no build command)
- Supabase (CDN client), table `outages (district, type, hours, created_at)`, RLS on, policies SELECT + INSERT for `anon`. SQL is in `supabase.sql`.
- Only the public anon key is in the code.

## AI log
**Prompts:**
1. "Study the exam PDF. I am student #8 ... build JaryqOff with Retro Terminal theme, Osh districts, top 3 worst districts, logic.js with pure functions, Supabase."
2. "Write SQL to create table outages with RLS and select/insert policies for anon."
3. "Redesign the UI into a modern 2027 Retro Terminal with a Hero section and Bento dashboard based on 3 visual references while keeping logic.js untouched and mobile-ready at 375px."

**One mistake of the AI:**
"The AI initially interpreted the Retro Terminal theme too literally as a plain 1990s DOS screen and hardcoded a GitHub Pages URL in README.md instead of the Vercel deployment. I fixed it by providing modern dark Bento UI references, verifying responsive layout at 375px, and updating the live link to Vercel."

## Change request (minute 60)
"No additional change request was assigned during the exam."

---
Made by Aidin Kalysbekov

# FalseGreen — GeekRoom form edit text (30 Dec 2026)

**Do NOT submit/edit without Pintu's go.** Submitted 29 Dec 2026, editable to 7 Jan 2027 23:59 IST.
**Track: 03 — Beat our agent. Problem: 04 — Customer support and experience.**
No TrajectDB claim anywhere — repo does not use TrajectDB.
✅ Verified 31 Dec 2026: live header now reads "Track 03 Beat our agent · Problem 04 customer support" (commit 9b451e0 already deployed); live site + repo return 200; tests 88/88 re-run.
⚠️ Screenshot fix 31 Dec: `03-rules-approve.png` was an exact duplicate of `02` — retaken after approving rules (44/44, 44/46, "You approved 7 of 7 rules"), visually verified. All 4 screenshots now distinct.
Demo script ready: `demo-script.md` (2:30, own voice unless organisers allow AI voice — ask first). Recording queue: after tonight's SignBridge → Incident Copilot → Munshi → MedDroid; record by 5 Jan, edit form only on Pintu's go before 7 Jan 23:59 IST.
OUTREACH.md is tracked public with uncommitted names — Pintu's git rm/history decision still needed before 6 Jan; never `git add -A` in this repo.

## Screenshots to upload (in submission-screenshots/)
1. `01-home.png` — hero: evals green, false day-3 return reason
2. `02-lies-planted.png` — 0/44 and 0/46 caught by original checks, rules to approve
3. `03-rules-approve.png` — after approval: 44/44 and 44/46 caught, 0 true replies flagged
4. `04-results.png` — recorded Future AGI eval table (22 Dec, labelled not live)

## Paste-ready fields

**Project name:** FalseGreen

**Team:** Tech Bro (solo)

**Track:** 03, Beat our agent

**Problem:** 04, Customer support and experience

**One line:** FalseGreen plants proven lies in a support agent's replies and shows which ones your evals miss.

**Live:** https://falsegreen-futureagi.vercel.app

**Repo:** https://github.com/pintu544/falsegreen-futureagi

**Demo video:** [add link after own-voice recording — check AI-voice rule first]

**Presentation:** [add link if made; screenshots above can be attached instead]

**Problem**
Teams ship support agents because their evals are green. Ours passed 24 of 24 while telling a test customer something false: that skincare returned on day 3 of 30 was outside the return period. No eval read the reply.

**What it does**
FalseGreen changes one fact in a true reply, proves the new reply is false, and checks whether your evals notice. It then picks the reply rules that would have caught the lies, and a person approves them. Every score shows two numbers: lies caught, and true replies wrongly flagged.
On 44 held-back lies from our own planter, it caught 44. On 46 lies in new wording, it caught 44. It wrongly flagged 0 of 24 true replies in each set. We wrote both sets ourselves, so these scores don't show how it does on strangers' lies. The site shows every lie it misses.

**How we used Future AGI (Track 03)**
We ran groundedness and context adherence on six replies, 12 evals in total, with IDs in the repo. Groundedness failed all four lies, and also failed one of two true replies. Context adherence gave our skincare lie a full 1.0, because we had given it only the policy and not the ticket. After groundedness failed the true refund reply, we changed how the agent cites the policy. The new reply passed.
Larger run, 24 replies, pass marks set first: groundedness caught 11 of 12 lies, wrongly failed 0 of 12 true replies. Context adherence caught 11 of 12 lies, wrongly failed 1 of 12 true replies. Each eval caught the lie the other missed; they were given different inputs, so this doesn't show which is better.
Trace of one full run: 9c75a726a781438cb202951b56ff7e6d

**Stack**
Plain JavaScript, Node's built-in test runner, one Vercel function, Future AGI hosted evals, traceAI. Tests 88/88.

**Limits (honest)**
One small demo agent on synthetic data. No language model writes the replies. No outside team has used FalseGreen yet, and no outsider lies collected yet. Mutation testing applied to facts in customer replies.

## Do not claim
Outside users/pilot, TrajectDB use, LLM-written replies, Future AGI misses lies in general, groundedness beats adherence, combined 12/12.

## Update — 31 Dec 2026 (rules research + score pass)
- Official page checked today (spaces.geekroom.co.in/hackathons/future-agi-hacks): Track 03 Beat our agent / Problem 04 confirmed correct for FalseGreen. Track 04 is Best use of TrajectDB — PolicyProof is Problem 04, NOT Track 04; never file it as Track 04.
- Multiple entries: official page says "Every project enters one track" and one prize per project; NO public rule found on one-team-multiple-projects or AI-voice demo. Both unconfirmed — ask organisers / check Spaces dashboard before filing PolicyProof as second entry or using AI voice. Registration closes 31 Dec 23:59 IST — a second entry may need registration tonight.
- Doppler (names only): FI_API_KEY/FI_SECRET_KEY absent; FUTURE_AGI_API_KEY/FUTURE_AGI_SECRET_KEY present. FalseGreen code already accepts both names. PolicyProof adapter wants FI_* — rename mapping needed there (repo processing needs Pintu go, execution-risk notice).
- README track label fixed Track 04 → Track 03/Problem 04. Tests 88/88, live+repo 200, 4 screenshots distinct.
- Remaining Pintu: OUTREACH.md decision before 6 Jan, own-voice demo (or organiser AI-voice answer), form edit go before 7 Jan 23:59 IST.

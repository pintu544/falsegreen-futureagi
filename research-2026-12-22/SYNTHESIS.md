# FalseGreen synthesis, 22 December 2026

## Status

The code and copy changes below are written, but **nothing has been run**. This session was not allowed to run Node: `npm test` and `npm run score` were both refused. The 9/9 result was for the old code and does not cover this version. I traced the new tests by hand and fixed one bug that way. That does not replace running them.

First step for the next session, from the project folder:

```sh
npm test && npm run score
```

Nothing was deployed or submitted, and no keys were read.

## Seat scores

| Seat | Value /25 | Live /25 | No made-up answers /25 | Agent design /25 | Bonus /10 | Today /110 | With video, repo and screenshots |
|---|---:|---:|---:|---:|---:|---:|---:|
| Muse | 15 | 18 | 19 | 11 | 6 | **69** | 74 |
| Grok | 16 | 17 | 17 | 10 | 6* | **66** | not given |
| Codex | 15 | 18 | 16 | 11 | 7 | **67** | not given |
| Kiro | 15 | 18 | 18 | 10 | 6 | **67** | 72 |
| Cursor | 15 | 17 | 18 | 11 | 6 | **67** | 73 |

*Grok's bonus is worked out from its total.

The average is 67. The earlier projection of 82 to 84 was too high.

All five agreed on three problems: the scores were circular, no outside team had used it, and the agent design was thin. Muse, Grok, Kiro and Cursor also found that E-07 was still broken in the agent and that the page showed the FalseGreen score before approval. Codex called the approval step cosmetic.

## Track decision: move to 04

**Choose Track 04, Customer support and experience.**

- The demo is a returns agent that told a customer something false. Muse reports that the guide lists a returns and refunds agent as a Track 04 idea.
- Codex read the official page and also found that Track 02 is about agents solving coding problems in a company's codebase. We have no answer to that.
- Staying in 02 means building a second, coding agent. The seats put that at 6 to 16 hours. That time is better spent on lies written by outsiders and one real outside team.

Kiro could not open the guide, and I did not check it either. Pintu should confirm the wording and whether the registered track can be changed.

**Likely Track 04 question: what happens when the agent doesn't know?** In the 24 synthetic cases, 5 are expected to go to a person and 19 get a decision.

## What changed

| Problem | Change |
|---|---|
| E-07 was fixed only in the test harness | The agent's own reply now takes its reason from the deciding clause. The harness uses that reply. The old engine is kept, and a test compares both. See `docs/E-07-BEFORE-AFTER.md`. |
| Rules matched the planter's exact phrases | `src/claims.js` reads claims from the text, then compares them with the facts. It handles Rs, INR, number words, percentages, negation, any day count, any clause, decisions, approvals and claimed actions. |
| The prover never read the reply | A lie now needs a false value and the exact words in the finished reply. The prover does not use the claim reader, so proof and scoring stay separate. |
| The held-back set used the same sentence patterns | The new-wording set (46 lies, 24 reworded true replies) has its own score, and the page lists every mistake. |
| Some lie types were on only one side of the split | Lies alternate within each type. Wrong reason now has two lies, not one. Lies about cases with no decision were cut, except wrong decision. |
| Approval showed the result early | No FalseGreen score is calculated until a person approves rules, and only approved rules run. |
| One score could mislead | Added the "Flag everything" row. |
| "Writes the missing check" was untrue | It now picks from rules written by hand, and the copy says so. Memory claims are gone. |
| Judge mode called a true reply a miss | It now handles unchanged, empty, true and missed replies separately. A judge can choose a fact and a false value, and misses can be saved to the export. |
| Outside teams could not use it | `scripts/import.mjs` plants lies in their answers and scores their evals' verdicts. It runs locally. |
| Outside text was inserted as HTML | The page now writes all text as plain text. |
| The trace was several separate traces | It is now written as one nested trace. It records that no human approved that run. |
| Copy overclaimed | README, demo script, submission pack and page rewritten. The old 79/79 and 39/39 scores are withdrawn. |

### Known weak points

- **The new-wording set is not blind.** I had read it before writing the rules, so its score will flatter them. Only lies from people who haven't seen the rules can fix this.
- **The original checks still catch zero by design.** We say so on the page.
- **Still no language model or tool use in the agent.** This is the biggest gap in the agent design score.
- **The Future AGI route has no rate limit**, so repeated clicks could use up credits.
- **Future AGI still has no overall score**, only six recorded replies and a one-reply button.

## New score

These are my estimates, not measurements.

| | Value | Live | No made-up answers | Agent design | Bonus | Total /110 |
|---|---:|---:|---:|---:|---:|---:|
| As it stands, not run | 15 | 17 | 18 | 11 | 6 | **67** |
| Tests pass and page checked | 16 | 18 | 20 | 11 | 6 | **71** |
| Plus deploy, repo, video, trace and screenshots | 17 | 20 | 20 | 12 | 8 | **77** |
| Plus outsider-written lies and one confirmed outside miss | 20 | 21 | 22 | 12 | 9 | **84** |

At 77 it could reach the final. I don't see it winning without outside proof. Going well past 84 would need a real agent loop, such as a model that writes the replies and new lies while code still decides what is true.

## Plan to 7 January

| When | Work | Done when |
|---|---|---|
| 23 Dec | Run tests and scores, fix failures, check the page on desktop and phone. Put the measured numbers in the README and script. Don't edit the new-wording rows. | Tests pass, numbers recorded |
| 23 Dec | Confirm the track. Create the repo with the old version as the first commit. | Track settled, before and after visible in history |
| 23 to 24 Dec | Ask 8 to 10 people who haven't seen the rules to write lies from five true replies and their facts. Score them once before changing any rule. | At least 25 outside lies and one honest score |
| 23 to 29 Dec | Message 15 to 20 agent teams. Run the import tool with anyone who replies. | Target: 3 teams, 1 confirmed miss |
| 26 to 28 Dec | Check the credit balance, then set pass marks before running Future AGI on a sample of lies and true replies. Re-run the E-03 reply. | A counted Future AGI score with eval IDs |
| 28 Dec | Run the trace and take screenshots. Add a rate limit. | One nested trace visible in the dashboard |
| 29 Dec to 1 Jan | Only if the work above is done: let a model word the replies, with code still checking them. | Working, or dropped on 1 Jan |
| 3 Jan | Freeze features and evidence. If no outside team took part, say so. | Final numbers |
| 4 to 5 Jan | Deploy, record the video, check every spoken number against the export. | Video and live site match |
| 6 Jan | Submit after Pintu's go, one day early. | Confirmation saved |

## Only Pintu can do these

1. Allow `npm test` and `npm run score`, or run them.
2. Confirm Track 04 in the guide and change the registration if needed.
3. Approve a public repo and the next deploy. The live site still shows the old claims.
4. Send the outreach messages and get written permission for any quote.
5. Provide Future AGI access for the larger run and the trace, and set a credit limit.
6. Decide whether to add a language model, and which key to use.
7. Record or approve the video voice, after checking the event's rules on AI voice.
8. Give the final go to submit.

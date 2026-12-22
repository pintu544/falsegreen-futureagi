# Raising the score: 22 December to 6 January

**Plan on 77 out of 110. 84 is the good case, and it needs other people to take part.** Today's estimate is 67.

Every score here is our own estimate, not a judge's. The starting point and the 71, 77 and 84 levels come from `research-2026-12-22/SYNTHESIS.md`. The order and the point ranges follow Codex's suggestion. Where dates differ from SYNTHESIS.md, use these.

## Moves, in order

| # | Move | Gain | Total if it works | Owner | Finish by |
|---|---|---:|---:|---|---|
| 1 | Prove the current version works, then deploy it | +4 | 71 | Muse, with Pintu's approval | Thu 24 Dec |
| 2 | Score lies written by people who haven't seen the rules | +2 to 4 | 73 to 75 | Pintu asks, Muse scores | Wed 30 Dec |
| 3 | Evidence package: video, trace, screenshots, larger Future AGI run | +6 | 79 to 81 (77 without move 2) | Both | Tue 5 Jan |
| 4 | One outside team runs its own evals on our planted lies | +2 to 4 | 81 to 85 | Pintu finds them, Muse runs it | Sun 3 Jan |
| 5 | Let a language model write the replies | Unknown | Not counted | Pintu decides, Muse builds | Drop if not working by Fri 1 Jan |

Moves 1 and 3 are in our hands. Moves 2 and 4 depend on replies, and the holidays may slow those down.

### 1. Prove it works, then deploy

`npm run score` has been run and its numbers are in the README. I found no recorded `npm test` result for the current code, and the live site is still the old version.

- **Muse:** run `npm test`, save the output, and check the page on desktop and phone.
- **Muse:** add a rate limit to the Future AGI route before the link goes to any community. Without one, repeated clicks can use up credits.
- **Pintu:** approve the deploy and provide a personal Vercel key for it.
- **Muse:** deploy, then check the live page against the README numbers.

**Done when:** tests pass, and the live page shows the current version and the same numbers.

### 2. Lies from outsiders

Our rules catch 44 of 46 lies in new wording, but the same author wrote the lies and the rules. This is the weakest part of our evidence.

- **Pintu:** send the messages in `OUTREACH.md` from 24 Dec, once move 1 is done.
- **Muse:** save the lies exactly as written and score them once before changing any rule.

**Done when:** we have at least 25 lies from 5 or more people, and one published score.

Expect a score below 44/46. Publish it anyway. An honest lower number should be worth more than a perfect one we wrote ourselves.

### 3. Evidence package

- **Muse, by 28 Dec:** run the trace, take screenshots, and re-run the E-03 reply on Future AGI. Until that re-run passes, say "changed", not "fixed".
- **Muse, by 30 Dec:** set pass marks, then run a larger Future AGI set. Pintu sets the credit limit first.
- **Pintu, by 28 Dec:** confirm Track 04 in the guide and check that the registration can be changed.
- **Pintu, 4 to 5 Jan:** record the video, or approve the voice after checking the event's rules on AI voice.
- **Muse, 5 Jan:** check every spoken number against the export.

**Done when:** the video, repo, live site and screenshots all show the same numbers.

### 4. Outside pilot

One team sends 5 to 10 answers with the facts behind them. We plant lies, they run their own evals, and we score the result with `scripts/import.mjs`.

- **Pintu:** find the team, and get written permission before using a name, quote or result.
- **Muse:** prepare the set, keep the answer key private, and write the team's report.

**Done when:** one team has sent back its results. The top of the range needs a lie their evals missed, which they confirm. If their evals catch everything, report that and expect the low end.

### 5. Language model replies, last

The agent uses no language model, which is the biggest gap in its design score. A model could word the replies while code still decides what is true.

It could also add wrong replies, break the demo or change numbers we have already recorded. Start on 29 Dec only if move 1 is finished and move 3 is on schedule. Pintu picks the model and key.

## What the total could be

| What happens | Estimate |
|---|---:|
| Only move 1 | 71 |
| Moves 1 and 3, nobody outside replies | **77** |
| Plus outsider lies or a pilot, not both | 79 to 81 |
| Plus both | 81 to 85, planning figure **84** |

- 84 is slightly above the middle of its range, so treat it as a target.
- 77 may be enough to reach the final. I don't expect it to win.
- Nothing is added for move 5.

## Calendar

| Date | Pintu | Muse |
|---|---|---|
| Wed 23 Dec | Approve tests and deploy, provide the Vercel key | Tests, page check, rate limit |
| Thu 24 Dec | Send the first messages | Deploy and check the live page |
| Mon 28 Dec | Confirm the track. Send one follow-up to anyone who hasn't replied. | Trace, screenshots, E-03 re-run |
| Wed 30 Dec | Last day to collect lies | Score the lies, finish the larger Future AGI run |
| Fri 1 Jan | Keep or drop the language model | Show whether it works |
| Sun 3 Jan | Get final permissions | Freeze features and numbers |
| Mon 4 to Tue 5 Jan | Record the video | Final deploy and number check |
| **Wed 6 Jan** | **Give the go to submit** | Submit and save the confirmation |
| Thu 7 Jan | Spare day. Deadline is 23:59 IST. | |

If nobody outside has taken part by 3 Jan, the submission says so.

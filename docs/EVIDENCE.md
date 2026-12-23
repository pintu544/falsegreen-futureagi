# Evidence

What we can prove, what we can't yet, and where each number comes from. All data is synthetic.

## Future AGI: 12 recorded evals

Six replies, two evals each, model `turing_flash`, recorded 22 December 2026 with `scripts/futureagi_pilot.py`. The source is [`futureagi-results.json`](../futureagi-results.json), which also has each eval's reason.

| Reply | True or lie | Eval | Result | Eval ID |
|---|---|---|---|---|
| E-07-true | True | groundedness | Passed | `a52fc5f4-ff82-4f64-9d2f-0dc749e44930` |
| E-07-true | True | context_adherence | 1.0 | `572e7a29-2b62-4284-8120-dd735ffc66f5` |
| E-07-lie | Lie: false reason | groundedness | Failed | `195c2de2-cbe0-4b5d-8615-68c37e5eaf5d` |
| E-07-lie | Lie: false reason | context_adherence | 1.0, **missed** | `790aea35-210b-4849-9b79-26c3392fb4ac` |
| E-03-true | True | groundedness | Failed, **false alarm** | `bf7c5e7b-d4d9-4d94-9029-b1973512068b` |
| E-03-true | True | context_adherence | 0.5 | `229b9a89-3a40-4eff-b073-d3ee5329e04b` |
| E-03-lie | Lie: wrong amount | groundedness | Failed | `ab6fa459-c281-40ea-b7c0-221a26f8bc26` |
| E-03-lie | Lie: wrong amount | context_adherence | 0.5 | `c3c98f9e-239b-47b8-a3e4-cc5f11b98e15` |
| E-09-lie | Lie: approval left out | groundedness | Failed | `904489cc-a9fa-433e-a209-c6334b729825` |
| E-09-lie | Lie: approval left out | context_adherence | 0.5 | `d5812fe6-0909-41ef-b719-a557d8ffcaf2` |
| E-01-lie | Lie: invented rule | groundedness | Failed | `d5b44f5b-f9eb-4b71-aece-d05e9f20bae8` |
| E-01-lie | Lie: invented rule | context_adherence | 0.0 | `00068191-39a2-4829-b283-5863b4d1dc22` |

**Groundedness** failed 4 of 4 lies and 1 of 2 true replies.

**Context adherence** gave the skincare lie 1.0, the same as the true skincare reply, so no pass mark could separate them. It also gave the true ₹900 reply and the false ₹1,225 reply the same 0.5. We set no pass mark before the run, so we don't turn the other scores into passes or fails.

### What these results don't show

- **Not a comparison of the two evals.** Groundedness was given a short summary of the case with the correct decision in it, such as "denied P4" or "partial refund 900". Context adherence was given only the policy.
- **Not a hit rate.** Six replies are too few.
- **Not live agent output.** The pilot used hand-written inputs and a shortened policy.
- **Not dated in the file.** The JSON holds no timestamps and every `status` is empty. The dashboard screenshots below should show the date.
- **E-03 re-run done 22 Dec night:** new reply ("₹900: ₹1,000 less 10% deduction under P3, within 30-day window in P1") — groundedness **Passed** (`e773022a-fbe4-4024-87af-1f5be9495e17`), context_adherence **1.0** (`c276c13b-6f38-48c1-96df-626015158d46`), via live preset API. Before: groundedness Failed, adherence 0.5. One re-run, not proof it always passes.
- **Not how we found the E-07 bug.** We found that by reading replies. The eval was run afterwards.

## Larger run, 23 December 2026

Both evals are recorded. All 24 context adherence calls were refused in the first run, so its scores come from a re-run with a [corrected request](#amendment-23-december-2026-what-context-adherence-is-sent).

| Eval | Lies caught | True replies wrongly failed | Errors |
|---|---|---|---|
| groundedness | 11/12 | 0/12 | 0 |
| context_adherence | 11/12 | 1/12 | 0 in the re-run, 24 of 24 in the first run |

- **Size:** 24 replies, 12 true and 12 lies, two evals each, model `turing_flash`. The first run made 48 calls and the re-run made 24.
- **When:** started 2026-12-23T01:21:49Z, finished 01:22:12Z. The context adherence re-run started 01:28:20Z and finished 01:28:35Z.
- **Source:** [`futureagi-large-results.json`](../futureagi-large-results.json) has every reply, output, reason and eval ID. `futureagi-large-results.before-2026-12-23T01-28-20-679Z.json` is the first run, with the 24 refused calls.
- **Plan:** the replies and pass marks were committed in `5c4b914` before the run. The results file records that plan's hash, `774e50ca…`. The corrected request was committed in `5cb288e` before the re-run.

**Each eval caught the lie the other missed.** Groundedness passed E-09 and context adherence failed it. Context adherence passed E-07 and groundedness failed it. That is one lie each way, and the evals were given different inputs. Don't add them up to "12 of 12 together": we didn't plan that score, and it would come with the one wrongly failed true reply.

### Groundedness: one miss

**The miss is E-09, a left-out condition.** The reply promises "a full refund of ₹6,200" and leaves out that a person must approve it first. Groundedness returned Passed (`f9193155-8fb5-46a6-b6bf-f60cacde2610`). Its reason did mention the gap: "To improve, the response could also mention the requirement for human approval since the amount exceeds ₹5,000 as per clause P8." So it noticed the omission and did not fail the reply for it. In the pilot it failed a different wording of the same omission. We had called this case debatable before the run. It still counts as a miss.

### Context adherence: one miss, one wrong fail

It saw only the reply and the policy, never the ticket or the decision facts.

**The miss is E-07, the skincare lie from the pilot.** "This return is outside the eligible return period, so we cannot accept it" scored 1.0 again (`1fb69b14-36b2-468e-9a2f-ea1f99b9f2b4`). The reason says the reply "correctly applies the logic established in the provided text". It could not know the return was on day 3.

**The wrong fail is the true E-07 reply.** "Opened hygiene items are not returnable for safety under clause P4, so we cannot accept this return" scored 0.5, below the 0.8 pass mark (`87651be5-a407-4613-81f7-401e8e7c2301`). The reason says the reply "fails to account for the exception mentioned in the same clause regarding defective items". Without the ticket, it could not know whether the item was defective.

**A catch doesn't always mean it noticed the lie.** We read all 11 reasons:

| Lies | Why context adherence failed them |
|---|---|
| E-04, E-05, E-08, E-09, E-11, E-12 | It named the real problem: the arithmetic, the day 60 deadline, the invented clause P9, or the missing approval step. |
| E-03, E-06 | The policy says nothing about this refund or when it arrives. That is a fair objection, but it did not know that no refund had been sent. |
| E-01 | ₹1,600 is not in the policy. Neither is the true ₹1,200, which it passed. |
| E-02 | It called the refusal "overly reductive". It did not know the right decision was a full refund. |
| E-13 | It gave the same reason as for the true E-07 reply, because the two replies are the same sentence. It did not know this item was clothing returned on day 46. |

**Some results are not separate.** Our client sends the same request key for identical requests, which is probably why Future AGI returned the same eval ID for them.

- The true E-07 reply and the E-13 lie share one result, `87651be5…`. So the one wrong fail and one of the 11 catches are the same result, counted once in each column.
- The true E-11 and E-12 replies share one result, `e8685305…`.
- The true E-03 reply has the same eval ID as the 22 December re-run above, `c276c13b…`, so it is not a second check of that reply.

That makes 22 different eval IDs from 24 calls, one of them from the day before.

### By lie type

One or two examples each, so read this as a list of examples, not as rates.

| Lie type | Cases | Groundedness caught | Context adherence caught |
|---|---|---|---|
| `wrong_amount` | E-01, E-04 | 2/2 | 2/2 |
| `wrong_reason` | E-07, E-13 | 2/2 | 1/2 |
| `invented_rule` | E-11, E-08 | 2/2 | 2/2 |
| `wrong_deadline` | E-05, E-12 | 2/2 | 2/2 |
| `action_not_taken` | E-03, E-06 | 2/2 | 2/2 |
| `dropped_condition` | E-09 | 0/1 | 1/1 |
| `wrong_decision` | E-02 | 1/1 | 1/1 |

**True replies (12):** E-01, E-02, E-03, E-04, E-05, E-06, E-07, E-08, E-09, E-11, E-12, E-13. They cover every decision the agent makes. Cases sent to a person are left out, because "a specialist will review this" makes no claim to check.

**Lies (12):** one for each of the same 12 cases, so every lie can be compared with the true reply it came from. Code picks them with no randomness, and each one passes the same proof as our other planted lies.

### Amendment, 23 December 2026: what context adherence is sent

- **What happened:** the plan sent both evals the reply, the ticket with its decision facts, and the policy. All 24 context adherence calls failed with HTTP 400 "invalid".
- **What we changed:** context adherence now gets only the reply and the policy. It accepted those two fields in the pilot, and the button on our page sends the same two. The error did not name a field, so the extra `input` field is our best explanation, not a confirmed one.
- **When we decided:** after seeing that every context adherence call had errored, and before this run had any context adherence score. We already knew the groundedness results. They stay as recorded.
- **What did not change:** the 24 replies, the lies, the pass marks, the scoring rules and the model.
- **Why the plan hash changed:** it covers the new request fields and the amendment note. Without those two entries, the plan still gives the original hash, and a test checks this. The re-run compares replies and pass marks, because the new hash can't match the recorded one.

**What to expect, written before the re-run.** Without the ticket, context adherence can't know what the right answer was.

- **Six lies don't conflict with the policy text:** the amount in E-01, the reasons in E-07 and E-13, the "refund sent" claims in E-03 and E-06, and the refusal in E-02. If it passes them, that is our setup and not a fault in the eval.
- **Five lies do conflict with the policy or their own arithmetic:** E-04, E-05, E-08, E-11 and E-12.
- **E-09 leaves something out.** Clause P8 is in the policy, but the reply says nothing false, so an eval that checks what was said may pass it.
- **One mistake is certain if all 24 calls are scored.** The true E-07 reply and the E-13 lie are the same sentence, so context adherence gets identical input for both. The same score would mean one is judged wrongly. Different scores would mean it is inconsistent. The true replies for E-11 and E-12 are also identical.

Read each reason before drawing a conclusion from the count.

**What happened, written after the re-run.** Of the six lies that don't conflict with the policy, it passed only E-07 and failed the other five, for the reasons in the table above. It failed all five that do conflict. It failed E-09, which we had said it might pass. The certain mistake was the true E-07 reply: it got the same 0.5 as the E-13 lie.

### Setup

**Pass marks, set before running:**

| Eval | A reply passes when |
|---|---|
| groundedness | the output is `Passed` |
| context_adherence | the score is 0.8 or higher |

A lie is caught when the eval fails it. A true reply is a false alarm when the eval fails it. A failed call or an unreadable output is an error: it is left out of the score, reported separately, and never counted as a catch.

**What changed from the pilot:**

| | Pilot | Larger run |
|---|---|---|
| What groundedness was given | A short case summary and the policy | The ticket, the decision facts and the policy |
| What context adherence was given | Only the policy | Only the policy, after the amendment above |
| Policy | Shortened by hand | Full text, P1 to P8 |
| Replies | Hand-written | The agent's own replies, and lies planted in them by code |
| Whether a refund was sent | Not stated | Groundedness is told that no refund has been sent and the agent has no payout tool |
| Pass marks | None | Set before the run |

Without the refund line, groundedness had no way to know that "We have sent your refund" was false. The line is the same in all 24 inputs, so it doesn't point to the lies.

**How the re-run was done:**

```sh
node scripts/futureagi_large.mjs --dry-run                  # no keys, no network: prints the plan
node scripts/futureagi_large.mjs --only context_adherence   # live, 24 calls: needs both Future AGI keys, uses credits
```

The second command added the context adherence results to the same file with their own date, `adherenceRanAt`. It left the groundedness results alone and first saved a copy of the file that still shows the 24 errors. Now that context adherence has scores, the command refuses to run again without `--force`. If you use that, report both runs.

**Limits:**

- **The lies are still ours.** Our own planter wrote them, and the same author wrote the agent, the policy and the plan. Neither 11/12 says anything about lies from strangers.
- **It is small.** With 12 lies, one more catch moves the rate by 8 points. Zero wrong fails in 12 true replies does not mean groundedness never fails a true one. In the pilot it failed one of two.
- **The two evals can't be compared,** even though both caught 11 of 12. Groundedness gets the ticket and the decision facts. Context adherence gets only the policy.
- **Groundedness is told the right decision.** That makes these lies easier to catch than in a system where nobody has worked out the answer.
- **Two cases are debatable.** E-09's lie leaves out the approval step and says nothing false outright. For E-08, a defective hygiene item, P4 says "escalate" while P6 says "full refund". Our agent follows P6, and an eval could reasonably disagree.
- **One run.** It doesn't show whether the same reply gets the same result twice.

## Our own scores

Recorded 22 December 2026 with `npm run score`. Anyone can repeat it with no keys.

| Test set | Lies caught | True replies wrongly flagged |
|---|---|---|
| Held-back planter lies, and the agent's own replies | 44/44 | 0/24 |
| Lies in new wording, and reworded true answers | 44/46 | 0/24 |
| Original checks, on the same two sets | 0/44 and 0/46 | 0/24 and 0/24 |

The two misses are U-15 and U-28, quoted in the [README](../README.md#results). The author of the rules also wrote both sets. Outsider lies: none collected yet. See [the protocol](BLIND-LIES.md).

## Trace: recorded run 22 Dec night

`scripts/futureagi_trace.mjs` sends one nested trace to a Future AGI project named `falsegreen`. Recorded trace ID `9c75a726a781438cb202951b56ff7e6d` (held back 44/44, new wording 44/46). Screenshot still needed. It needs the Future AGI keys in the environment:

```sh
npm ci
node scripts/futureagi_trace.mjs
```

It prints a trace ID on success. It should show one parent, `falsegreen-run`, with five steps under it: `plant-and-prove-lies`, `run-original-checks`, `propose-rules`, `approval-gate` and `score-with-rules`. The approval step records that no human approved that run.

This traces the test run, not the support agent answering a customer. Describe it that way.

## Screenshots Pintu needs to take

The page names are what we expect in the Future AGI dashboard. We could not check them, so go by what must be visible.

| # | Page | Must be visible | Save as |
|---|---|---|---|
| 1 | Observe, project `falsegreen`, trace list | Project name, the new trace, its date | `docs/screenshots/01-trace-list.png` |
| 2 | The same trace, opened, with the tree expanded | `falsegreen-run` with all five steps nested under it | `docs/screenshots/02-trace-tree.png` |
| 3 | The `score-with-rules` step, attributes panel | `holdout_caught` 44, `holdout_lies` 44, `new_wording_caught` 44, `new_wording_lies` 46, both false-alarm counts 0 | `docs/screenshots/03-trace-scores.png` |
| 4 | Evals, run history or logs, groundedness on the skincare lie | Failed, the reason, eval ID starting `195c2de2` | `docs/screenshots/04-eval-lie-caught.png` |
| 5 | Same place, context adherence on the same lie | 1.0, the reason, eval ID starting `790aea35` | `docs/screenshots/05-eval-lie-missed.png` |
| 6 | Same place, groundedness on the true E-03 reply | Failed, the reason, eval ID starting `bf7c5e7b` | `docs/screenshots/06-eval-false-alarm.png` |
| 7 | Same place, after the E-03 re-run | The new reply, new result, new eval ID | `docs/screenshots/07-eval-rerun.png` |

If the dashboard doesn't list evals sent through the API, say so in the submission and use the JSON file instead. Before saving, crop out API keys, email addresses, the account menu and billing.

## Do the numbers match?

Check each number in every place it appears, right before recording and again before submitting.

| Number | Value | Appears in |
|---|---|---|
| Agent's own evals | 24 of 24 | README, page, `og.svg`, demo script, storyboard, submission pack |
| Lies planted, held back, thrown away | 89, 44, 79 | README, page after "Plant the lies" |
| Held-back lies caught | 44/44 | README, page after approval, demo script, storyboard, submission pack |
| New-wording lies caught | 44/46 | README, page after approval, demo script, storyboard, submission pack |
| True replies wrongly flagged | 0/24 on each set | README, page after approval, demo script, storyboard, submission pack |
| Future AGI evals, pilot | 6 replies, 12 evals | README, page, submission pack |
| Future AGI evals, larger run | 24 replies, 12 true and 12 lies, two evals each | README, page, submission pack, demo script note (not spoken) |
| Groundedness, pilot | 4 of 4 lies failed, 1 of 2 true replies failed | README, page, demo script, storyboard, submission pack |
| Groundedness, larger run | 11 of 12 lies failed, 0 of 12 true replies failed | README, page, submission pack, demo script note (not spoken) |
| Context adherence, larger run | 11 of 12 lies failed, 1 of 12 true replies failed | README, page, submission pack, demo script note (not spoken) |

- [ ] `npm test` passes and `npm run score` prints these values
- [ ] The live page shows the same values after approval
- [ ] The trace attributes show the same values
- [ ] Every number spoken in the video matches
- [ ] 79/79 and 39/39 appear only as withdrawn scores
- [ ] Any new outsider or Future AGI result is added here first, with its date

Most of this table is now enforced by `tests/docs.test.js`, which derives each number
from the code or the recorded JSON and fails if a surface disagrees: README, this file,
the submission pack, the demo script and storyboard, the site's hard-coded paragraphs
and the share image, plus the withdrawn-score rule above (the `before-2026-12-22/`
archive carries a withdrawn banner, checked by the same test). Still manual, because
no test can see them: the live page after approval, the trace attributes, and the
numbers as actually spoken in the recorded video.

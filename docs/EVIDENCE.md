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
| Future AGI evals | 6 replies, 12 evals | README, page, submission pack |
| Groundedness | 4 of 4 lies failed, 1 of 2 true replies failed | README, page, demo script, storyboard, submission pack |

- [ ] `npm test` passes and `npm run score` prints these values
- [ ] The live page shows the same values after approval
- [ ] The trace attributes show the same values
- [ ] Every number spoken in the video matches
- [ ] 79/79 and 39/39 appear only as withdrawn scores
- [ ] Any new outsider or Future AGI result is added here first, with its date

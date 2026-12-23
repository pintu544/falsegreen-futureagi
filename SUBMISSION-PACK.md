# Submission pack: FalseGreen

**Do not submit without Pintu's go.** Deadline: 7 January 2027, 23:59 IST. Plan: submit on 6 January.

## Status, 23 December 2026

| Item | Status |
|---|---|
| Track | 04, Customer support and experience. Saved on the dashboard. |
| Repo | Public |
| Live site | Current. Redeployed 23 December 2026 under the personal Vercel account; live page, share image and larger-run results verified byte-identical to the repo, and the numbers match the README (groundedness 11/12, 0/12; context adherence 11/12, 1/12). |
| Our own scores | Recorded. See [Evidence](docs/EVIDENCE.md). |
| Future AGI evals, pilot | 6 replies, 12 evals, recorded with IDs |
| Future AGI evals, larger run | Done 23 December: 24 replies, pass marks set first, recorded with IDs. Groundedness: 11/12 lies caught, 0/12 true replies wrongly failed. Context adherence, after a corrected request: 11/12 and 1/12. [Details](docs/EVIDENCE.md#larger-run-23-december-2026). |
| Future AGI trace | Recorded `9c75a726a781438cb202951b56ff7e6d`, screenshot pending |
| Future AGI screenshots | Not taken |
| Video | Not recorded. [Script](demo-script.md) and [storyboard](docs/demo-storyboard.html) are ready. |
| Lies from outsiders | [Protocol](docs/BLIND-LIES.md) ready, none collected |
| Outside teams | None yet |

## Ready to paste

The field names below come from our notes on the participant guide. Match them to the real form.

**Project name:** FalseGreen

**Team:** Tech Bro (solo)

**Track:** 04, Customer support and experience

**One line:** FalseGreen plants proven lies in a support agent's replies and shows which ones your evals let through.

**Live:** https://falsegreen-futureagi.vercel.app

**Repo:** https://github.com/pintu544/falsegreen-futureagi

**Video:** `[add link after recording]`

**Problem**

> Teams ship support agents because their evals are green. Ours passed 24 of 24 while telling a test customer something false: that skincare returned on day 3 of 30 was outside the return period. No eval read the reply.

**What it does**

> FalseGreen changes one fact in a true reply, proves the new reply is false, and checks whether your evals notice. It then picks the reply rules that would have caught the lies, and a person approves them. Every score shows two numbers: lies caught, and true replies wrongly flagged.
>
> On 44 held-back lies from our own planter, it caught 44. On 46 lies in new wording, it caught 44. It wrongly flagged 0 of 24 true replies in each set. We wrote both sets ourselves, so these scores don't show how it does on strangers' lies. The site shows every lie it misses.

**How we stop made-up answers**

> The facts come from a written policy and code, not a language model. A planted lie counts only if the facts say it is false and the finished reply really states it. A person approves the reply rules before they count. When the written policy doesn't cover a case, the agent sends it to a person.

**How we used Future AGI**

> We ran groundedness and context adherence on six replies, 12 evals in total, with IDs in the repo. Groundedness failed all four lies, and also failed one of two true replies. Context adherence gave our skincare lie a full 1.0, because we had given it only the policy and not the ticket. After groundedness failed the true refund reply, we changed how the agent cites the policy. The new reply passed.
>
> We then ran a larger set of 24 replies, with the replies and pass marks committed before the run. Groundedness caught 11 of 12 lies and wrongly failed 0 of 12 true replies. The lie it passed left out that a person must approve the refund first.
>
> Context adherence was given only the reply and the policy. It caught 11 of 12 lies and wrongly failed 1 of 12 true replies. Its first 24 calls were refused, so we corrected the request and ran it again with the same replies and pass marks. It gave the skincare lie 1.0 again, because it could not see the return was on day 3. The true reply it failed is, word for word, one of the lies it caught on another ticket, so both got the same result.
>
> Each eval caught the lie the other missed. They were given different inputs, so this doesn't show which is better. Our own planter wrote these lies, so it doesn't show how either does on strangers' lies.
>
> We also sent one trace of a full test run, ID `9c75a726a781438cb202951b56ff7e6d`.

Still to add: the trace screenshot, once it is taken.

**Stack**

> Plain JavaScript, Node's built-in test runner, one Vercel function, Future AGI hosted evals, traceAI.

**Setup**

> ```sh
> git clone https://github.com/pintu544/falsegreen-futureagi
> cd falsegreen-futureagi
> npm ci
> npm test
> npm run score
> npm start
> ```
> No keys are needed for these. The Future AGI button works on the live site.

**Limits**

> One small demo agent on synthetic data. It uses no language model. No outside team has used FalseGreen yet. The idea of planting faults to test a test suite is called mutation testing, and Mendmark already applies it to agent evals. FalseGreen applies it to the facts in customer replies.

## Future AGI bonus

| Asked for | What we have | Still needed |
|---|---|---|
| Trace of one full run | `scripts/futureagi_trace.mjs`, one nested trace | Take screenshots 1 to 3 |
| Evals on a small set, with scores | Pilot: 6 replies, 12 evals, with IDs. Larger run: 24 replies, both evals, with IDs. Groundedness 11/12 lies caught, 0/12 true replies wrongly failed. Context adherence 11/12 and 1/12. | Screenshots 4 to 6 |
| One thing fixed because a trace or eval showed it | Groundedness failed the true E-03 reply, partly because it cited P1 for the deduction. The agent now cites P3 for the deduction and P1 only for the 30-day window. | Re-run done: groundedness Passed `e773022a…`, adherence 1.0. Take screenshot 7. |

The screenshot list is in [Evidence](docs/EVIDENCE.md#screenshots-pintu-needs-to-take).

## Do not claim

- outside users, outsider lies or a pilot, until they exist
- that an eval found the E-07 bug. We found it by reading replies.
- that FalseGreen writes new checks. It picks from rules written by hand.
- that a language model writes the replies. [The spike](docs/LLM-LOOP.md) has only run against a stand-in.
- that Future AGI misses lies in general
- that groundedness beats context adherence, or that together they catch 12 of 12. They are given different inputs, and we didn't plan a combined score.
- that context adherence checked the ticket. It saw only the reply and the policy.
- the old 79/79 and 39/39 scores

## Only Pintu can do these

1. Approve the next deploy, with a personal Vercel key.
2. Send the outreach and the outsider-lie sheet from 24 December.
3. Set a Future AGI credit limit before any more live eval runs. None are needed for this pack.
4. Take the seven dashboard screenshots by 28 December.
5. Ask the organisers whether an AI voice is allowed, then record the video on 4 or 5 January.
6. Pick a language model, key and spending limit by 30 December, or drop that idea.
7. Get written permission before using anyone's name, quote or result.
8. Compare this pack with the real form, then give the final go on 6 January.

## Message to agent teams (Pintu sends)

> I built a tool that checks whether an AI agent's evals notice wrong answers. Could you share 5 to 10 example answers with the facts behind them, nothing sensitive? I'll send back a set with some facts changed. Run your evals on it, send me which ones they flagged, and I'll send you a private report. I won't publish anything without your written OK.

# Submission pack: FalseGreen

**Do not submit without Pintu's go.**

- **Track:** 04, Customer support and experience. Confirm against the participant guide, and check that the registered track can be changed.
- **Team:** Tech Bro (solo)
- **Live:** https://falsegreen-futureagi.vercel.app. This is still the old version until the next deploy.
- **Repo:** https://github.com/pintu544/falsegreen-futureagi (public)
- **Video:** not recorded yet

**One line:** FalseGreen plants proven lies in a support agent's replies and shows which ones your evals let through.

**Problem:** Teams ship support agents because their evals are green. Ours passed 24 of 24 while telling a customer something false, because no eval read the reply.

**How we stop made-up answers:** The facts come from a written policy and code, not a language model. A planted lie counts only if the facts say it is false and the finished reply really states it. Every score shows lies caught next to true replies wrongly flagged. A person approves the reply rules before they count.

**Stack:** plain JavaScript, Node's built-in test runner, one Vercel function, Future AGI hosted evals, traceAI.

**Future AGI bonus**

| Asked for | What we have | Still needed |
|---|---|---|
| Trace of one full run | `scripts/futureagi_trace.mjs`, rewritten as one nested trace | Run it, take a screenshot |
| Evals on a small set, with scores | `futureagi-results.json`: 6 replies, 12 evals, with IDs | A larger set, a screenshot |
| One thing fixed because a trace or eval showed it | Groundedness failed the true E-03 reply, partly because it cited P1 for the deduction. The agent now credits P3 for the deduction and P1 only for the 30-day window. | Re-run that eval on the new reply. Until then, say "changed", not "fixed". |

We found the E-07 bug by reading the replies ourselves, so don't claim an eval found it.

**Do not claim:** outside users, that FalseGreen writes new checks, that Future AGI misses lies in general, or the old 79/79 and 39/39 scores.

**Message to agent teams (Pintu sends):**

> I built a tool that checks whether an AI agent's evals notice wrong answers. Could you share 5 to 10 example answers with the facts behind them, nothing sensitive? I'll send back a set with some facts changed. Run your evals on it, send me which ones they flagged, and I'll send you a private report. I won't publish anything without your written OK.

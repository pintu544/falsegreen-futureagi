# E-07: before and after

E-07 is opened skincare, returned on day 3. The policy denies it under clause P4 (opened hygiene items, safety). It is not late.

| | Customer reply from `decide()` in `src/engine.js` |
|---|---|
| Before | "This return is outside the eligible return period, so we cannot accept it." |
| After | "Opened hygiene items are not returnable for safety under clause P4, so we cannot accept this return." |

**Cause.** The old code had one sentence for every denial, whatever clause decided the case. The original checks compared the decision, clause, amount and approval, and never read the reply, so they stayed green.

**What was wrong with the first "fix".** `trueReply()` in `src/falsegreen.js` wrote a correct sentence for the test harness, while the agent itself kept sending the false one. The README called that fixed. It was not.

**The fix, 22 December 2026.** `composeReply()` in `src/engine.js` is now the only place a customer reply is written, and the reason comes from the deciding clause. The harness uses the agent's own reply instead of writing a cleaner one.

**Where the old code is.** The previous engine is kept unchanged at `docs/before-2026-12-22/src/engine.js`. A test imports both versions and compares their E-07 replies. This folder has no git history, so that snapshot is the only record here.

**What E-07 is.** A real bug in our own demo agent, on synthetic data. No real customer received this message.

**Hosted evidence.** `futureagi-results.json` holds the recorded Future AGI verdicts for both sentences: groundedness returned Failed for the old one and Passed for the new one. Those runs used hand-written inputs from `scripts/futureagi_pilot.py`, not a live call to the agent.

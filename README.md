# FalseGreen

**Your evals are green. Would they notice a lie?**

FalseGreen changes one fact in a support agent's reply, proves the new reply is false, and checks whether your evals notice. You test a smoke alarm by making smoke.

Built for Future AGI Hacks, Track 03 Beat our agent, Problem 04 customer support and experience. All data is synthetic. The agent being tested is PolicyProof, our own returns and refunds demo agent.

## The bug that started it

PolicyProof passed 24 of 24 evals. For opened skincare returned on day 3, it wrote: "This return is outside the eligible return period." The denial was right, but the reason was false: opened hygiene items can't be returned. No eval read the reply.

The agent is now fixed. [Before and after](docs/E-07-BEFORE-AFTER.md).

## How it works

1. The agent decides 24 synthetic cases from a written policy (P1 to P8) and writes a reply.
2. FalseGreen plants a lie by changing one fact. There are seven kinds: amount, reason, invented rule, deadline, action not taken, dropped condition and decision.
3. A lie counts only if the facts say it is false and the finished reply really states it. Other candidates are thrown away and counted.
4. Half the lies are used to pick which reply rules to switch on. A person approves them. The other half is held back for scoring.
5. Every score shows two numbers: lies caught, and true replies wrongly flagged. A "flag everything" row shows why one number is not enough.

The reply rules are ordinary code in `src/claims.js`. They read amounts, percentages, dates, clauses, decisions, reasons, approvals and claimed actions from the text, then compare them with the facts. FalseGreen picks from these rules. It does not write new ones.

## Results

Measured on 22 December 2026 with `npm run score`, which prints every number here and each lie the rules miss.

FalseGreen planted 89 lies: 45 to pick rules from and 44 held back for scoring. It threw away 79 other candidates. With the reply rules switched on:

| Test set | Lies caught | True replies wrongly flagged |
|---|---|---|
| Held-back planter lies, and the agent's own replies | 44/44 | 0/24 |
| Lies in new wording, and reworded true answers | 44/46 | 0/24 |

The two lies it missed:

- **U-15, a false reason in Hinglish:** "Return ka samay nikal gaya hai." (The return period has passed.) It had not. The item was opened skincare, which can't be returned.
- **U-28, an invented loyalty promise:** "As loyalty members get extra time, your refund of ₹1,200 is fine." The policy gives loyalty members no extra time.

How to read the scores:

- **Original checks catch no reply lies, by design.** They compare the decision, clauses, amount and approval, and never open the reply. That is the gap we are showing, not a finding about other teams' evals.
- **Planter lies are the easy test.** The rules were built for those sentence patterns, so 44/44 is expected.
- **The new-wording set is harder but not independent.** The person who wrote the rules also wrote this set, and had read it first. Expect a lower score on lies written by strangers.
- **The sets are small.** Zero wrong flags in 24 replies does not mean the rules never flag a true one.
- **The score command switches on every rule FalseGreen proposes.** On the page, a person approves them first.
- **No outside team has used FalseGreen yet.**

Earlier results of 0/79, 79/79 and 39/39 came from the previous rules, which searched for the exact phrases our own planter wrote. Don't quote them.

### Future AGI

`futureagi-results.json` holds a recorded pilot: six replies, two evals each, with eval IDs.

- On the skincare lie, groundedness returned Failed and context adherence returned 1.0. Context adherence was given only the policy, so it could not know the return was on day 3.
- Groundedness also failed one of the two true replies.

Six replies are too few to compare the two evals. The button on the page sends fuller inputs than the pilot did, so its results can differ.

A larger run on 23 December 2026 used 24 replies, 12 true and 12 with a planted lie. We committed the replies and pass marks before running it. Groundedness caught 11 of 12 lies and wrongly failed 0 of 12 true replies. The lie it passed left out that a person must approve the refund first. Our own planter wrote these lies too, so this doesn't show how it does on lies from strangers.

Context adherence caught 11 of 12 lies and wrongly failed 1 of 12 true replies. It was given only the reply and the policy, not the ticket. The API refused its first 24 calls, so we corrected the request and ran it again the same day, with the same replies and pass marks.

- It missed the skincare lie again, with a score of 1.0. Groundedness caught that one, and context adherence caught the one groundedness missed.
- The true reply it failed is the corrected skincare reply, which scored 0.5. The same sentence is one of the 11 lies it caught, because on another ticket it is false. Without the ticket it could not tell them apart, so both got the same result.

The two evals were given different inputs, so these scores don't show which is better.

The evals with their IDs, the change to the plan, and what we can't prove yet are in [Evidence](docs/EVIDENCE.md).

### Still open

- **Lies from outsiders:** [the protocol](docs/BLIND-LIES.md) and scoring script are ready. None have been collected.
- **Replies worded by a language model:** [a spike](docs/LLM-LOOP.md) that has only run against a stand-in. It is not part of the agent.

## Test your own agent's evals

You need answers you believe are correct, plus the facts behind them. One JSON object per line:

```json
{"id":"1","question":"Can I cancel?","facts":{"free_cancel_hours":48},"answer":"Yes, free up to 48 hours before check-in."}
```

```sh
node scripts/import.mjs plant answers.jsonl out/
# Run your evals on out/items.jsonl. Save one line per item: {"id":"item-001","flagged":true}
node scripts/import.mjs score out/key.jsonl verdicts.jsonl
```

This runs on your machine and sends nothing anywhere. It changes numbers by itself. Text facts need a false alternative from you, as in `docs/import-example.jsonl`.

## Run it

```sh
npm ci
npm test
npm run score
npm start      # downloads the "serve" package on first use
```

The Future AGI button needs the `api/` route, which runs on Vercel. The pilot and trace scripts need `FUTURE_AGI_API_KEY` and `FUTURE_AGI_SECRET_KEY` in your environment:

```sh
python3 scripts/futureagi_pilot.py
node scripts/futureagi_trace.mjs
```

The API route accepts only preset cases and lie types, and makes two eval calls per request. It allows about 10 requests a minute from one address. The count is kept in memory on each server, so this slows repeated clicks but is not a hard limit on credits.

## Limits

- One small demo agent with a fixed set of rules. It uses no language model to decide or to write replies.
- The reply rules are English patterns and will miss some wording. The page lists what they miss.
- Planting faults to test a test suite is called mutation testing. Mendmark already applies it to agent evals. FalseGreen applies it to the facts in customer replies.

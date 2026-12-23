> **Withdrawn archive (before 22 December 2026).** Kept only so tests can run the old agent. Its scores (0/79, 79/79, 39/39), Track 02 and "writes the missing check" claim are withdrawn — do not quote them. Current numbers: [docs/EVIDENCE.md](../EVIDENCE.md).

# FalseGreen

**Your evals are green. Would they notice a lie?**

FalseGreen plants proven lies in an AI agent's customer-facing answers and
shows which ones your evals let through — then writes the missing check and
proves it on held-out lies. You test a smoke alarm by making smoke.

Future AGI Hacks, Track 02 (Engineering at enterprise scale). Synthetic demo
data throughout; the agent under test is PolicyProof, a returns/refunds agent.

## The fault that started it (real)

PolicyProof passed 24/24 local evals while case E-07 (opened skincare, day 3)
replied: *"This return is outside the eligible return period."* False — denied
under hygiene clause P4, and the evals never checked the reply text.

## How it works

1. True answers are built from structured facts (decision, amount, clause,
   reason, deadline, approval, action).
2. The planter mutates **one fact** per answer across 6 lie types:
   wrong amount, wrong reason, invented rule, wrong deadline,
   action not taken, dropped condition. A prover verifies each lie is false
   by construction; unprovable candidates are discarded and counted.
3. Three checker suites on the same answers:
   **A** original checks (never read the reply) · **B** Future AGI hosted
   `groundedness` + `context_adherence` (turing_flash) · **C** A + FalseGreen
   reply-fact consistency check.
4. Headline numbers always paired: lies caught **and** false alarms on true
   answers. Learn/holdout split before check-writing; holdout reported.
5. The check-writer proposes a check from survivor clusters; a human
   approves it before it joins the suite.
6. Judge mode: edit a true reply into your own lie and watch it get caught —
   or become a new test case.

## Measured results (22 Dec 2026)

Local suite: **79 proven lies** planted (65 candidates discarded),
original checks caught **0/79**, FalseGreen check caught **79/79**
(held-out **39/39**), false alarms **0/24** true answers.
Caveat: held-out lies use the same operators; judge/outside lies are the
true generalisation test.

Future AGI pilot (`futureagi-results.json`, 6 cases × 2 templates,
turing_flash, idempotent): groundedness caught the E-07 wrong-reason lie
(Failed) while context_adherence scored it **1.0** — context alone lacks
ticket facts, setup matters. Groundedness also false-alarmed one true
answer (E-03). Eval IDs and reasons are in the results file.

One full run traced to Future AGI Observe project `falsegreen`
(`scripts/futureagi_trace.mjs`).

## Run

```sh
npm test
npm start          # static UI; cloud button needs the Vercel api/ route
# Real Future AGI pilot (keys in env, never commit them):
FUTURE_AGI_API_KEY=... FUTURE_AGI_SECRET_KEY=... python3 scripts/futureagi_pilot.py
npm i && FUTURE_AGI_API_KEY=... FUTURE_AGI_SECRET_KEY=... node scripts/futureagi_trace.mjs
```

Server endpoint `api/futureagi-eval.js` accepts preset case/lie IDs only
(server rebuilds inputs), caps at 2 hosted calls, uses Idempotency-Key
hashes so repeats are not re-charged, and falls back gracefully.

## Honesty / prior art

Mutation testing for agent evals is prior art (e.g. Mendmark). FalseGreen
applies it to customer-answer facts with proof-by-construction, measures
Future AGI templates head-to-head, and validates the written check on
held-out lies plus false-alarm rate. The model never decides truth or
score; every number is counted from a saved run. No claim that Future AGI
generally "misses lies" — misses are attributed to unchecked fields or
missing context in the setup.

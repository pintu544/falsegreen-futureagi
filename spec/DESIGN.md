# DESIGN — FalseGreen
Stack: dependency-free static UI + Vercel serverless api/ + Node tests.
Reuse PolicyProof src/engine.js+cases.js as agent-under-test (copied).
- src/falsegreen.js: factsFromDecision, trueReply, LIE_TYPES, plantLie,
  proveLie, checkOriginal, checkReplyFacts, runSuite (learn/holdout split,
  planner memory weighting), proposeCheck.
- api/futureagi-eval.js: preset case+lie only, groundedness/context_adherence,
  turing_flash, Idempotency-Key sha256, timeout, env keys, fallback JSON.
- lib/futureagi.js: pure payload/idempotency/parse helpers (tested, mock fetch).
- scripts/futureagi_pilot.py: REST pilot, capped, idempotent, writes
  futureagi-results.json (IDs/scores only).
- scripts/futureagi_trace.mjs: @traceai/fi-core pinned devDep, manual spans
  run→plant→prove→check→propose→approve, graceful absent.
- UI: dark console, green=caught, red=survived lie, amber=false alarm.
  Hero E-07 story, A/B/C bars, lie grid, judge mode, approval gate.
Visual: impeccable, no emoji icons, system fonts, mono numbers.

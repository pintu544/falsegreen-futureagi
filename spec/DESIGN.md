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

## Page, 22 December 2026
- Order: hero with the E-07 evidence, wall and approval side by side, scores,
  write your own lie, one lie up close, recorded Future AGI table.
- The wall is the one bright element: a cell per lie, hollow red = got past,
  solid green = caught. The hero never shows a FalseGreen score, because no
  score exists until a person approves the rules.
- Judge mode shows the facts first, then both verdicts. A reply checked before
  approval is checked again after it.
- No inline styles or scripts, so the CSP in vercel.json needs no exceptions.
  All motion sits behind prefers-reduced-motion. tests/page.test.js checks both.
- JS and CSS revalidate on every visit because their names carry no hash.
- .vercelignore keeps internal notes off the public site.

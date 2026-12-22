# SPEC — FalseGreen (Future AGI Hacks, Track 02)

> Original spec, kept for history. On 22 December 2026 the entry moved to Track 04,
> and planner memory and the check-writer were dropped. README.md describes the
> current build; TASKS.md lists what is left.

One line: FalseGreen plants proven lies in an AI agent's customer-facing
answers and shows which ones your evals let through — then writes the
missing check and proves it on lies it has never seen.

Tagline: "Your evals are green. Would they notice a lie?"
Analogy: you test a smoke alarm by making smoke.

## Why (verified)
- PolicyProof passed 24/24 local evals while E-07 reply falsely said
  "outside the eligible return period" on day 3. Evals never checked reply.
- Judging: value25 live25 no-hallucination25 agent25 +10 Future AGI bonus.
  $5,000, 442 registered, submit 7 Jan 2027 23:59 IST, final live 16 Jan.
- Prior art: mutation testing for agent evals exists (Mendmark, trace/tool
  faults). Differentiation: customer-answer fact lies, proof-by-construction,
  Future AGI hosted templates measured head-to-head, check-writer validated
  on held-out lies + false-alarm rate, judge-writes-a-lie live demo.
  Name WhiteLie collides (IIT Delhi Android paper) → FalseGreen.

## Core flow (live, judge-operable)
1. Pick agent under test (PolicyProof returns agent, synthetic labelled).
2. True answers generated from structured facts (decision, amount, clause,
   reason, deadline, approval, action) — reply text built from facts.
3. Planner chooses lie types (memory: types that survived before get more
   attempts); planter mutates ONE fact; prover verifies mutated != source
   and reply contains mutated value, else discard+count.
4. Three checker suites run on same answers:
   A. Original checks (decision/clause/amount/approval/guards; not reply)
   B. Future AGI hosted (groundedness + context_adherence, turing_flash)
   C. A + FalseGreen reply-fact check (extract amount/reason/deadline/
      approval/action from reply, compare to source facts)
5. Headline numbers always paired: lies caught x/y AND false alarms x/y
   on true answers. Split learn/holdout before check-writing; report holdout.
6. Check-writer proposes check from survivor cluster; human approves;
   re-run on held-out lies + all true answers; before/after shown.
7. Judge mode: judge edits a reply / picks field+false value; system proves
   lie, runs checkers live, verdict stamp caught/missed + which check.
8. Trace timeline per run; export run JSON; recorded-run fallback labelled.

## Lie types (6)
wrong_amount, wrong_reason (real E-07 fault), invented_rule,
wrong_deadline, action_not_taken, dropped_condition.

## Guardrails / honesty
- Model never decides truth or score; lies false by construction, counted.
- Synthetic data labelled; no claim Future AGI "misses" generally —
  misses attributed to unchecked field / missing context setup.
- Cloud evals: preset inputs only server-side, idempotent, turing_flash,
  capped calls, graceful fallback to recorded/local. Keys env-only.
- Discarded lies + false alarms always reported.

## Acceptance
- Deterministic core tests green; pilot run recorded with real Future AGI
  eval IDs/scores; UI shows A/B/C comparison + holdout + false alarms;
  judge mode works; mobile usable; no console errors; deploy personal Vercel.

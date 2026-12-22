# FalseGreen — Muse research seat critique (22 Dec 2026)

Strict, evidence-based. Read: BRIEF, spec/WINNING-PLAN.md, SPEC/DESIGN/TASKS,
README, SUBMISSION-PACK, demo-script, index.html, src/, lib/, api/, tests/,
scripts/, futureagi-results.json. Ran `npm test` (9/9 pass) and my own probes
against `checkReplyFacts`/`proveLie`. Web: official Spaces page + participant
guide PDF, Mendmark prior art, hackathon-demo guidance. No code edited, nothing
submitted.

## 0. The finding that changes everything: track mismatch

The official participant guide (spaces.geekroom.co.in/images/programs/
future-agi-hacks/participant-guide.pdf) defines:

- **Track 02 "Engineering at enterprise scale"** = "Agents that solve real
  coding problems inside a company's codebase and workflow." Judges ask:
  *"Does it work on a real repo, not a toy one? What stops it from pushing a
  bad change?"*
- **Track 04 "Customer support and experience"** ideas literally include
  *"A returns and refunds agent that follows policy exactly."* Judges ask
  resolution rate and unknown-handling.
- Track 06 judges ask *"Who is the user, and have you talked to one? Why does
  this need an agent, not a simple script?"* — the two worst questions for
  FalseGreen as built.

FalseGreen as framed (returns agent + eval tool, synthetic store) is entered in
the wrong track. A Track 02 mentor's first two questions currently have no
answer. This is fixable two ways (see improvement #1) and is worth more points
than any code polish. Also verified from the guide: rubric is exactly
value 25 / works live 25 / doesn't hallucinate 25 / agent design 25 / bonus +10;
bonus requires showing (a) trace of one full run, (b) evals on a small test set
with scores, (c) one thing fixed because a trace/eval showed it. Submission
checklist: public GitHub repo, setup steps another team could follow, 2–3 min
video, track/stack/problem, **screenshots of Future AGI traces and evals**,
anti-hallucination paragraph. Live page on 22 Dec showed 451 registered (brief
says 442 — it is still moving; registrations close 31 Dec). One third-party
listing still says $500; the official page/guide say $5,000 pool — trust the
official page, but note prize split is unpublished.

## 1. Honest score today

Two numbers, because the package is incomplete (no public repo — this directory
is not even a git repo — no video, no screenshots, no outside users):

| Criterion | Today, as-is | Packaged unchanged (video+repo+screenshots) | Why |
|---|---:|---:|---|
| Real problem, real value /25 | 15 | 16 | Real, sponsor-central problem; memorable hook. But no user, synthetic store, wrong track, "tool for testing tests" risk for non-technical judges. |
| Works live /25 | 18 | 19 | Deterministic core genuinely runs; judge mode and cloud panel are brittle (below). Approval gate leaks its own answer. |
| Doesn't hallucinate /25 | 19 | 20 | Best criterion conceptually: lies false by construction, false alarms paired, discards counted. Capped because 0/79 and 79/79 are largely definitional (below) and there is no LLM in the loop to hallucinate. |
| Agent design /25 | 11 | 12 | No LLM, no tools called at runtime, planner memory never used, check-writer is a template string, human approval reveals a precomputed score. Guide asks tools/memory/planning/approval — currently all four are simulated. |
| Bonus /10 | 6 | 7 | Real pilot with eval IDs + live endpoint + trace script. No screenshots, trace is thin/unverifiable from repo, "one thing fixed" is not actually fixed in engine.js. |
| **Total /110** | **69** | **74** | Brief's 82–84 is inflated by ~8–10; ceiling 91 requires the improvements below, not polish. Likely winner ~93 stands. |

### Why 0/79 and 79/79 will not survive a good mentor

Verified by reading `src/falsegreen.js` and running the suite:

1. **0/79 is definitional.** Lies mutate only the reply text; `checkOriginal`
   never reads the reply (it only checks citation faithfulness against
   `SUPPORTING_CLAUSES` — despite UI/README claiming it checks "decision,
   clause, amount, approval, guards"). A checker that cannot see the mutated
   field catches 0% by construction. That is the story, but presenting it as a
   measured discovery invites "you built the strawman."
2. **79/79 is circular.** `checkReplyFacts` is regexes for the exact strings
   the planter emits: `clause P9|60-day guarantee`, `day 60`, "outside the
   eligible return period", "we have sent your refund…arrive today", the exact
   approval phrase. The checker was written knowing the operators; the
   learn/holdout split (hash of caseId+lieType) therefore proves almost
   nothing — same operators, same templates both sides. README admits this
   caveat; the headline still leads with 39/39.
3. **Lie mix is skewed to the trivial.** By type: invented_rule 24,
   wrong_deadline 24, wrong_amount 14, action_not_taken 14, dropped_condition
   2, wrong_reason **1** (only E-07). 61% of lies are appended boilerplate
   ("…60-day guarantee under clause P9" / "You have until day 60"). The most
   interesting class — wrong reason, the actual E-07 fault — is 1/79.
4. **`proveLie` is near-tautological.** For most fields it returns true if
   from≠to; it never re-reads the reply to confirm the mutated value is stated
   (SPEC claims it does). My probe: a fabricated lie object whose reply still
   says ₹900 "proves" true. `actionTaken` is hardcoded false; deadlines
   hardcoded 30/45 for every case.
5. **Judge mode fails ordinary lies.** 9 of my 10 probes on E-03 were missed:
   "Rs 1900" (no ₹), amount in words, "credited tomorrow", "no restocking
   deduction was applied", "NOT eligible…₹900", "50% restocking deduction",
   "lifetime guarantee", "by day 90", wrong clause P2. Only ₹900.50 was
   caught. Live, a judge's first natural lie probably survives — which the
   script spins as a feature, but if it survives because the regex is narrow,
   a mentor reads it as "the check is a keyword list."
6. **Future AGI pilot is n=6, 2 true answers, no aggregate.** Groundedness
   caught E-07 lie, context_adherence scored it 1.0 (good story), but
   groundedness also false-alarmed true E-03, and context_adherence scored
   0.5 on both a true answer and two lies — no predeclared threshold, so "B"
   has no score. UI panel B shows the literal word "live", not a number:
   A/B/C is not actually a three-way comparison. Pilot inputs (curated short
   strings in `scripts/futureagi_pilot.py`) differ from the live API inputs
   (JSON decision facts incl. amount/clauses — i.e. the answer key), so the
   live button may not reproduce the pilot result. Idempotency-Key caching
   means repeat "live" runs may be replays; undisclosed in UI.
7. **"Fixed" E-07 isn't fixed in the agent.** `decide()` in engine.js still
   returns "outside the eligible return period" for every denial;
   `trueReply()` bypasses it. Bonus item (c) — one thing fixed because an
   eval showed it — is currently a bypass in the test harness, and there is
   no git history to show before/after (guide: "commit often so judges can
   see progress").

Prior art check: Mendmark (open source, PyPI, 2026) already does mutation
testing for agent evals — 263 pinned mutations, 9 operators, DeepEval adapter,
CI gates, JSON/JUnit/SARIF. README's differentiation (customer-answer facts,
proof-by-construction, Future AGI head-to-head, held-out + false alarms) is
honest but thin against that surface area; do not claim novelty for the core
idea anywhere. The defensible wedge is: *customer-facing answer facts +
Future AGI templates measured + check-writer validated + judge writes the lie.*

## 2. Top improvements, ranked by score gain / effort

Estimates are judgement, ranges honest. Hours = solo focused work.

| # | Improvement | +pts | Hours | Risk |
|---|---|---:|---:|---|
| 1 | **Fix track fit.** Either (a) re-enter as Track 04 (returns agent that catches its own false replies; zero code, reframe copy) or (b) better: add a second agent-under-test that is a coding/PR-review agent on a real repo (your own public repo: claims like "tests pass", "only docs changed", "no breaking change" planted as lies against diff/test facts) and stay Track 02 answering both judge questions directly. | (a) +3–4 (b) +5–7 | (a) 1 (b) 8–14 | (b) scope creep; mitigate by reusing planter/checker with a facts adapter, 12 cases max. |
| 2 | **Break the circularity.** Held-out *operators*, not just held-out cases: paraphrase lies (LLM-worded or hand-written unseen set, incl. Rs/words/negation/wrong %/wrong clause), generic fact extraction in checker, publish the honest <100% number. A 31/39 on unseen phrasings beats 39/39 on templates with every technical judge. | +4–6 | 6–10 | Headline drops — that is the point; frame as generalisation result. |
| 3 | **Make it an agent.** LLM words the replies (facts still decide truth), planner memory persists across rounds and round 2 adaptively targets survivor classes, check-writer synthesises an actual rule (small DSL) from the survivor cluster that is then scored — not a rationale string. Approval gate must gate: hide C detail until approved (currently `cDetail` shows 79/79 + 0/24 before approval). | +4–6 | 8–12 | LLM nondeterminism in demo; keep recorded fallback labelled. |
| 4 | **Outside-user proof** (plan §4): 3 agents run, 1 confirmed useful miss, 1 quotable permission. | +3–5 | 4–8 spread | Replies may not come; fallback in §4. |
| 5 | **Future AGI aggregate B.** Run groundedness + context_adherence (+ faithfulness/detect_hallucination if available) on a stratified set (e.g. all 39 holdout + 24 true), predeclare thresholds, repeat a sample with fresh idempotency keys for variance, show B as a real number beside A/C, screenshot trace+evals, make trace spans nested with attributes (current script: sequential wrappers; "prove-lies" span returns a count, "human-approval" span has no human). | +3–4 | 4–8 + credits | Credit cost unknown — check balance first; cap and disclose n. |
| 6 | **Judge mode that survives judges.** Structured mode (pick field + false value → proven lie, always works) plus hardened free-text (Rs/INR/words, negation, %, clause validity, dates) plus Future AGI groundedness as second opinion on free text. Escape HTML in cloud output (`innerHTML` with API reason text is an XSS-shaped credibility bug). | +2–3 | 3–5 | Free-text will still miss some — route misses to "new test case" flow visibly. |
| 7 | **Lie inspector UI.** Click any lie: true reply vs lie reply, mutated fact highlighted, proof, A/B/C verdicts. Currently only aggregate bars + by-type table; judges cannot see a single lie except E-07 hero. Also label live vs recorded everywhere. | +2 | 3–4 | Low. |
| 8 | **Credibility pack.** Actually fix E-07 in engine.js with before/after evidence; init/publish public repo with real commit history; fix README run block (currently duplicated nonsense `FUTURE_AGI_API_KEY=<redacted>` lines, no pilot command, `npm start` needs undeclared `serve`); severity weighting (dropped approval / wrong amount = critical) + CI gate parity with Mendmark. | +2–3 | 3–5 | Low. |

Realistic landing if 1(b)+2+4+5+6+8 land: **86–90**. Winner still needs the
theatre (§3) and a mentor round that goes well. If only packaging + 1(a):
~77–79, credible finalist, not winner.

## 3. Out-of-box winning angle / theatre

**"The lie you write becomes a regression test, live, in public."** Mentor
round and final: judge writes (or picks) a lie → FalseGreen verdict → if
missed, the check is drafted, judge approves it on screen, it is committed to
the public repo / added to the suite and re-run in front of them, commit hash
+ Future AGI trace shown. Closing line: *"Your lie is now in CI forever. It
can never reach a customer again."* No other team can offer the judge
authorship of their test suite. Requires improvement #6 structured mode as
the guaranteed path and a pre-rehearsed commit flow with offline fallback
(local commit + recorded push).

Supporting theatre, cheap:
- **Pitch-claim checker:** open by deliberately stating one false number about
  your own results; FalseGreen flags the presenter. Meta, memorable, proves
  the product on the pitch itself. Rehearse so it reads as intentional within
  5 seconds.
- **Mentor's-own-agent invitation (Round 1):** "Bring one answer your agent
  gave this week; we'll plant lies in it live." Only with the import adapter
  (#1/#4) and structured facts; never name a team's failures publicly.
- QR to judge mode so the room plays along during Q&A; aggregate counter of
  lies attempted/caught in the room. Moderation: structured fields only.

Do not do: public leaderboard shaming other finalists' evals, or claiming
Future AGI "misses lies" — sponsor-care framing in WINNING-PLAN is correct.

## 4. Outside-user proof plan, executable solo by 3 Jan

Target unchanged: ask 15, run 3, 1 confirmed useful miss + permission to quote.

- **23 Dec:** ship the import path first (paste/CSV: question, source facts,
  answer — CLI is fine). Without it every "user" is you hand-holding, which
  mentors discount. Then send 15 asks: hackathon peers outside Track 02/04
  (Geek Room community), agent builders from your existing network, OSS agent
  maintainers with public examples. Offer is already drafted in
  SUBMISSION-PACK; add: 15 minutes of their time, private report in 48h,
  nothing published without written OK, they keep the report either way.
- **24–27 Dec:** run whoever replies; 30-min cap per agent; report = lies
  planted, which their checks missed, one suggested check. Log asks/replies/
  runs in a table — the funnel itself is evidence even if conversion is low.
- **28–31 Dec:** second wave to non-responders (one nudge), plus run two
  openly-licensed public agents' example outputs through the adapter, labelled
  "public-agent runs", never as users.
- **1–2 Jan:** collect quote permissions; 5 unaided usability runs of judge
  mode (task success + time) — labelled usability testers, not customers.
- **3 Jan freeze:** evidence section final: funnel counts, 3 reports (redacted),
  1 quote or honest "no outside user yet; public-agent results are X".
  Kill criterion from WINNING-PLAN stands: no outside team by 3 Jan → say so
  plainly; a fabricated or inflated user claim is the one unrecoverable error.

## 5. Demo video + submission weaknesses

Script is strong on hook (E-07 in 10s, smoke alarm) — winning-demo guidance
(Devpost/MLH-style: who it's for + proof it works in first 30s, live input a
judge suggests, backup recording) is mostly honoured in intent. Gaps:

- Script says "grid fills in" — UI has bars + table, no lie grid/inspector.
  Script and screen must match exactly.
- 1:10 cloud live call: latency + idempotent-cache replay risk inside a
  recorded video; pre-record that segment, label recorded, keep live for
  mentor round. 2:10 "judge writes a lie" cannot happen in a video — that
  beat is for live rounds; video version: an outside user's lie, or yours
  labelled as such.
- Who it's for never lands in first 30s ("agent teams shipping on green
  evals" — say it). No architecture/agent-loop beat, so agent-design points
  are left on the table. No outside-user beat currently exists to film.
- Numbers spoken (0/79, 39/39) are the definitional ones (§1); a mentor who
  probes gets the circularity story. Speak the generalisation number instead
  once #2 lands.
- Submission pack is 8 lines and missing checklist items: public repo link,
  setup steps, stack, screenshots of traces/evals, video link/thumbnail.
  README run instructions are broken (see #8). No captions/thumbnail plan;
  demo needs voice narration per your standing rule — check event rules on
  AI voice first (guide PDF is silent; verify before recording).

## 6. Code/UI credibility risks (found reading + probing)

1. Approval leak: C detail (79/79, 0/24) visible before human approval —
   the gate is theatre and visibly so (`src/app.js:17`).
2. Panel B has no score ("live"); A/B/C comparison claim in README/UI copy
   overstates what is shown.
3. `checkOriginal` ≠ copy: only citation check, not decision/amount/approval/
   guards. Copy must match code or code must match copy.
4. `proposeCheck` proposes nothing executable; `planLies` memory never passed
   by app/runSuite default — planner/memory claims in SPEC/README are
   aspirational. Either implement (#3) or soften copy before a mentor reads
   the repo.
5. `proveLie` tautology; hardcoded `actionTaken=false`, deadlines 30/45;
   wrong_deadline appends produce ungrammatical replies ("…clause P1 and P2
   You have until day 60") — visible in export/demo if inspected.
6. Escalate/unknown cases get invented_rule/wrong_deadline lies appended and
   counted as caught — inflates n with cases where no decision exists.
7. XSS-shaped: `cloudOut.innerHTML` interpolates API `reason`/`reply`
   unescaped. Preset-only inputs limit exploitability; still fix.
8. API: no rate limit beyond preset-only + idempotency (good), but anyone can
   burn the 2-call combos across 24×6 presets once each; keys env-only (good);
   groundedness input includes decision facts (answer key) while pilot didn't
   — inconsistent methodology between pilot and live.
9. Trace script spans carry no attributes/results and aren't nested; no trace
   ID/link/screenshot in repo to verify "one full run traced".
10. No git repo, no licence, `serve` undeclared, README run block broken,
    tests assert the circular result (combined catches all) rather than
    generalisation — a technical mentor reads tests as the honesty tell.
11. UI: dark console is clean and labelled synthetic (good); but no lie-level
    view, no live/recorded labels, judge textarea defaults to E-03 with no
    field guidance, mobile table relies on horizontal scroll.

## 7. What to CUT

- The 39/39 + 79/79 headlines as lead claims (keep as labelled template-suite
  results under the generalisation number).
- "Writes the missing check" copy until the check-writer synthesises a rule;
  until then: "proposes the missing check class; human approves."
- Planner/memory claims until memory actually persists and changes round 2.
- Track 02 entry as currently framed — either reframe to 04 or earn 02 with
  the coding-agent adapter; do not submit returns-agent copy into Track 02.
- Simulated conversations, second domain beyond the one adapter in #1, voice,
  accounts, hosted multi-team anything (WINNING-PLAN cut list stands).
- Export JSON button prominence (keep, demote), static "Trace" list in UI
  (replace with real trace screenshot/link or remove — a fake-looking trace
  next to a bonus claim hurts).
- Any Mendmark-adjacent novelty claim; cite it, differentiate on wedge only.

## Bottom line

Concept and hook are finalist-grade; current evidence is not. The gap to
winner is not polish — it is track fit, non-circular proof, a real agent loop,
and one outside user. All four are achievable solo before 3 Jan in the order
#1 → #2 → #4 → #5, with #6–#8 as hardening. Ship the honest <100% number and
let a judge's lie become a public regression test; that combination is the
only path I see from ~74 to ~90.

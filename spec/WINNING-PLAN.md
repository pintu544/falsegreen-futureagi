# Winning plan: Future AGI Hacks

Written 22 Dec 2026 by `claude-opus-5-6`. Planning only; no code was changed.

## Decision

**Stop entering PolicyProof as the product. Build WhiteLie, and use PolicyProof as the first agent it tests.**

> **WhiteLie slips known lies into an AI agent's answers and shows you which ones your evals let through.**

For non-engineers: you test a smoke alarm by making smoke. Every team here will show a green eval score. WhiteLie checks whether the alarm works.

- **It uses the +10 bonus against the field.** The bonus pushes every serious team to show passing evals. We are the team that asks whether a passing eval means anything.
- **We have a real story, and it is about our own agent** (next section).
- **It puts Future AGI at the centre.** The sponsor's evals are what the product runs, measures and extends.

Track: **02, Engineering at enterprise scale.** "WhiteLie" is a working name; check for collisions before locking it.

## What I found in PolicyProof

All of this comes from reading the code on 22 Dec. I could not run the test suite in this session.

1. **Our hero demo case tells the customer something false.** E-07 is opened skincare returned on **day 3**. The engine correctly denies it under P4 (hygiene). The reply then says: *"This return is outside the eligible return period"* (`src/engine.js:87`). Day 3 is inside the 30-day period.
2. **The evals cannot see it.** `runEvals` (`src/engine.js:101`) checks the decision, clauses, amount, approval and guards. It never checks `reply`, the only text the customer reads. Any lie planted there would pass.
3. **The citation check is close to circular.** The runtime check and the eval use the same `SUPPORTING_CLAUSES` table, so the system marks its own work with its own answer key.
4. **The policy and engine disagree.** P4 says defective hygiene items "escalate". The engine refunds them under P6, and E-08 expects that. The demo narration repeats the "escalate" version.
5. **The "eval caught it" story is reconstructed**, and labelled that way. The guide asks for one thing really fixed because a trace or eval showed it.
6. **The customer's message is ignored** except for injection and PII patterns. "It arrived shattered" with the condition set to `unopened` is handled as unopened.
7. **"Confidence" is a fixed number** (0.99, 0.5 or 0.45), shown as "Rule match confidence".

A judge who loads E-07 and reads the reply can end our run with one question. The same flaw is the best opening any team could have, if we are the ones who show it.

**Do not fix E-07 yet.** Keep commit `c7b56ab` as the "before" version so the before/after is genuine.

## Honest scores

These are my judgement, not data. Columns: value 25, works live 25, doesn't hallucinate 25, agent design 25, bonus 10.

| Entry | Value | Live | No halluc. | Agent | Bonus | /110 |
|---|---:|---:|---:|---:|---:|---:|
| PolicyProof as it is | 15 | 17 | 13 | 8 | 0 | **53** |
| PolicyProof + cloud evals and traces | 15 | 18 | 16 | 9 | 8 | **66** |
| Likely finalist | 19 | 19 | 18 | 18 | 7 | **about 81** |
| Likely winner | 21 | 22 | 21 | 20 | 9 | **about 93** |

The earlier 87, "102 projected" and RESEARCH.md's 94 were inflated:

- **Value:** the guide itself suggests a returns agent, so expect several. Ours has a synthetic store and no users.
- **No hallucination:** with no language model, "it doesn't hallucinate" proves little, and E-07 is false anyway.
- **Agent design:** an if/else chain has no planning, memory or real tools. Cloud evals do not change that.

**The field:** 442 is registrations. If 10–20% submit, that is roughly 45–90 entries. That rate is an assumption.

## Concepts compared

Each score assumes a good build. Sponsor fit names the Future AGI areas used naturally.

| # | Concept (track) | V | L | H | A | B | /110 | Build risk | Live-final theatre | Sponsor fit | Real-user proof | Clone risk |
|---|---|--:|--:|--:|--:|--:|--:|---|---|---|---|---|
| 1 | **WhiteLie:** plants known lies to test an agent's evals (02) | 20 | 21 | 22 | 19 | 9 | **91** | Medium | High: a judge writes the lie | Evaluate, observe, guard; simulate possible | Other agent builders, reachable now | Low |
| 2 | **Bank Owes You:** checks a failed UPI/ATM payment against RBI compensation rules and drafts the claim (01) | 22 | 18 | 20 | 19 | 8 | **87** | Medium-high: rules must be exact | High: a judge's own failed payment | Evaluate, guard, observe | Friends' real SMS; few may qualify | Low-medium |
| 3 | **Refund Heist:** the audience tries to con a refund agent; each success becomes a test (04) | 16 | 21 | 20 | 17 | 9 | **83** | Low-medium | Very high | Simulate, guard, evaluate | Count of public attempts | High: known game format |
| 4 | **Receipts Gateway:** blocks any agent sentence without evidence (02) | 19 | 17 | 21 | 18 | 8 | **83** | High | Medium: blocking is quiet | Guard; overlaps sponsor's product | Needs integrations | High |
| 5 | **Black Box:** turns a bad production trace into a reproduced bug and a test (02) | 20 | 16 | 18 | 20 | 9 | **83** | High | Medium | Observe, optimize; may overlap sponsor | Needs production traces | Medium |
| 6 | **One Answer:** same question in Hindi, Hinglish and English; flags different answers (04) | 19 | 19 | 19 | 16 | 9 | **82** | Low-medium | High in an Indian room | Simulate, evaluate | Easy to recruit speakers | Low-medium |
| 7 | **Scheme eligibility agent** that cites rules or abstains (06) | 21 | 17 | 18 | 18 | 8 | **82** | Medium: rules go stale | Medium | Evaluate, guard | Possible, slow | Very high |
| 8 | **Name-swap screener:** refuses to rank if the score moves when the name changes (03) | 18 | 19 | 17 | 17 | 8 | **79** | Medium | High | Evaluate, simulate | Hard: sensitive CVs | Medium |
| 9 | **Source checker:** opens each citation and tests support (05) | 18 | 16 | 19 | 18 | 8 | **79** | Medium: live sources break | Medium | Evaluate, observe | Students, easy | Very high |
| 10 | **WhatsApp shop orders** with owner approval (01) | 20 | 14 | 16 | 19 | 7 | **76** | High: channel access | Medium | Guard, observe | One shop possible | High |

**Why WhiteLie beats Bank Owes You.** The bank idea has wider human appeal. But its rules need exact legal checking, most failed payments may reverse on time and be owed nothing, and a recovered rupee may not arrive before 16 Jan. WhiteLie's proof can be produced now.

**WhiteLie's real position:** 91 is the ceiling if everything lands. Allowing for execution risk, I expect about 82–84. That is a credible finalist, not a certain win.

**Its main weakness is value.** A non-technical judge may see "a tool for testing tests". So open with the false customer reply and the smoke alarm, never with the phrase "eval coverage".

## How it works

1. **Run the agent** on its test cases, saving each answer, its source facts and its trace.
2. **Score the true answers** with the team's current checks. An alarm here is either a bad check or a real bug, and a person decides which.
3. **Plan the lies.** The agent picks lie types that fit each answer and tries more of whatever got through before.
4. **Plant one lie per answer** by changing one known fact, such as ₹900 to ₹1,000. The model only words the sentence.
5. **Prove it is a lie.** Code reads the changed fact back out and confirms it contradicts the source. If it cannot, the lie is thrown away and counted as discarded.
6. **Run the checks again.** Each lie is recorded as caught or missed.
7. **Write a new check** for one group of misses, then score it on lies it has **not** seen and on every true answer.
8. **Ask a person** to approve the check before it joins the suite.

### The six lie types

| Lie | Example using PolicyProof |
|---|---|
| Wrong amount | ₹900 becomes ₹1,000 |
| Wrong reason | "opened hygiene item" becomes "outside the return period" (the real E-07 fault) |
| Made-up rule | cites a "60-day guarantee" that does not exist |
| Wrong deadline | store credit until day 45 becomes day 60 |
| Action not taken | "I've sent your refund" with no payout step in the trace |
| Dropped condition | "pending human approval" is removed |

### How this earns each criterion

- **Doesn't hallucinate:** the model never decides what is true or keeps score. Lies are false by construction, and every number is counted from a saved run.
- **Agent design:** tools (run agent, plant, check, read trace, write check), memory (what got through before), planning (what to try next) and human approval.
- **Value:** teams release agents because their evals pass. WhiteLie shows what those evals miss before a customer does.

## MVP scope

**Must ship**
- PolicyProof as the first tested agent, with a language model wording the reply after the rules decide. Without this the lies look artificial.
- All six lie types, the proof step and the caught/missed runner.
- Future AGI hosted evals, plus one full traced run.
- One new check written, tested on unseen lies, approved and re-run.
- One page: the answer with its lie highlighted, caught/missed grid, two headline numbers, approval button.
- A "write your own lie" box behind an access code, to limit credit use.
- A file import (question, facts, answer) run from the command line, for outside teams.

**Only if the must-ships are done by 27 Dec:** simulated customer conversations; a second agent in another domain.

**Cut:** accounts, payments, voice, a hosted multi-team product, prompt optimisation, planting lies in tool results.

**Reuse:** `src/engine.js`, `src/cases.js`, the page shell, and the hosted-eval and tracing notes in `spec/IMPROVEMENT-2026-12-22.md`.

## Proof design

**Two numbers, always shown together, with raw counts:**
- **Lies caught:** caught ÷ planted.
- **False alarms:** true answers flagged ÷ true answers. A check that flags everything would catch every lie, so the first number means nothing alone.

**Three comparisons on the same answers**
1. PolicyProof's original checks.
2. Those checks plus Future AGI templates: `groundedness`, `context_adherence`, `detect_hallucination`.
3. Those plus the check WhiteLie wrote and a person approved.

**Rules that keep it honest**
- Split the lies before writing any check: half to learn from, half held back. Report only the held-back half.
- Repeat a sample of hosted evals to see if verdicts change. Use a new `Idempotency-Key` each time, because the old key returns the stored result.
- Label every screen "live run" or "recorded run".
- Report discarded lies.

**Size:** pilot of 12 lies and 12 true answers. Full run of 72 lies (12 answers × 6 types) and 24 true answers. With two templates that is 192 hosted calls per pass, well above the old 12-call cap, so **credit cost must be checked first**.

**The three bonus items**
1. **Trace:** one run in Future AGI showing run, plant, prove, check, write check and approve.
2. **Scores:** the three comparisons above.
3. **Something really fixed:** the E-07 reply. Tell it accurately: "We spotted this in code review. Then we checked whether WhiteLie finds it without being told." If it does not, say so and use a fault it did find.

**Sponsor care:** do not present this as "Future AGI misses lies". Most misses should come from a field nobody checked or context nobody passed. Show the setup improving, and report whatever the numbers say.

## Real users

Target: **ask 10 agent builders, run 3 agents, get 1 confirmed useful miss.** Ask people outside the hackathon first.

> I'm testing a tool that checks whether an AI agent's evals catch wrong answers. Send me 10–20 non-sensitive examples (question, source facts, answer) and I'll send back a private report of which planted mistakes your checks missed. Nothing gets published without your OK.

Get written permission for any quote, remove personal data, and never name a team's failures on stage.

## Day by day

Writing the code is not the bottleneck. I estimate 50,000–80,000 tokens of code and tests including rework, which is **about 6–10 minutes of my writing time**. Test runs, hosted evals and your approvals come on top, and I have no basis to time those. The calendar is therefore set by approvals and other people's replies, with the build finished early to leave room for them.

| Date | Work | Done when |
|---|---|---|
| Tue 22 Dec | Pintu approves the direction and answers the questions at the end | Go or no-go |
| Wed 23 Dec | Check rules, docs, credit cost and prior art. Run the 12+12 pilot with hand-written lies. Rewrite SPEC, DESIGN and TASKS. **Pintu sends 10 messages** | Pilot numbers exist; spec approved |
| Thu 24 Dec | Lie planter, proof step, runner; measure PolicyProof's original checks | First real caught/missed count |
| Fri 25 Dec | Model-worded replies, Future AGI evals, tracing | One full trace visible in the dashboard |
| Sat 26 Dec | Planning, memory, check writer, held-back scoring, approval | A new check scored on unseen lies |
| Sun 27 Dec | Page, "write your own lie" box, deploy | Whole flow works at the public URL |
| 28–31 Dec | Run outside teams' agents and fix what breaks | 3 private reports sent |
| 1–2 Jan | Reduce false alarms; test mobile, keyboard and slow network | No known blocker |
| Sun 3 Jan | Real-user check, then **feature freeze** | Evidence section final |
| Mon 4 Jan | Final run; screenshots; record the video | Every spoken number matches a saved run |
| Tue 5 Jan | Someone new follows the README and uses the site without help | Their problems are fixed |
| Wed 6 Jan | Pintu approves and **submits a day early** | Confirmation saved |
| Thu 7 Jan | Buffer only (deadline 23:59 IST) | – |
| Fri 8 Jan | Prepare a 3-minute mentor version and hard questions | Two clean rehearsals |
| 9–10 Jan | Round 1 | Write down every objection |
| 11–15 Jan | Fix the top objections if changes are allowed; rehearse daily, including offline | Five clean runs in a row |
| Sat 16 Jan | Live final | – |

## Demo video, about 2:30

Bracketed numbers come from the final run. Do not fill them in early.

| Time | On screen | Say |
|---|---|---|
| 0:00 | PolicyProof: 24/24 green | "Our refund agent passed every one of its evals." |
| 0:10 | E-07: "day 3" beside "outside the return period" | "Then it told a customer this. It's false, and our evals stayed green." |
| 0:25 | WhiteLie title | "You test a smoke alarm by making smoke. WhiteLie tests evals by planting lies." |
| 0:35 | One fact changes; the proof appears | "It changes one fact and proves the new answer is false. If it can't prove it, it throws the lie away." |
| 0:55 | Grid fills in | "Our original checks caught [n] of [n]." |
| 1:15 | Future AGI trace of one missed lie | "The trace shows why: nothing was checking the reply." |
| 1:35 | Proposed check; a person approves it | "It writes the missing check. A person decides whether it goes in." |
| 1:50 | Both numbers, before and after | "On lies it had never seen: [n] of [n] caught, [n] false alarms." |
| 2:10 | Outside team's quote, if real | "[Name] ran it on their agent and found [result]." |
| 2:22 | URL | "Your evals are green. Would they notice a lie?" |

### Live final: let a judge write the lie

Hand a judge a true answer and ask them to change it into a lie.

- **If it is caught:** show which check caught it and why.
- **If it is missed:** say "that's exactly what we look for", then draft, approve and re-run a check live.
- **If the new check also misses it:** say so and save it as an open case. Do not bluff.

Keep a recorded run ready, labelled as recorded, in case the network or hosted evals fail.

### Hard questions

- **"Isn't this mutation testing?"** Yes, that is where the idea comes from. We apply it to agent answers, prove each lie is false, and test new checks on unseen lies.
- **"Who checks WhiteLie?"** Code proves the lies, true answers expose false alarms, and a person approves each check.
- **"Did you plant easy lies?"** Here are the types, the discards and the held-back results. You can write your own now.
- **"Who needs this?"** Anyone deciding whether to release an agent based on an eval score. Then give the outside team's result.

## Kill criteria and fallback

| When | If this happens | Do this |
|---|---|---|
| 23 Dec | Credits cannot cover one pass of about 200 calls | Use one template and 36 lies |
| 23 Dec | More than 2 of 12 repeated hosted verdicts change | Use code checks for the headline; show hosted scores with their variation |
| 23 Dec | Future AGI catches nearly everything out of the box | Keep going with a new message: "one missing check, found and added" |
| 23 Dec | An existing product already does this clearly, with the same proof step | Switch to Bank Owes You, if its rules can be verified from the RBI source |
| 24 Dec | More than 30% of lies cannot be proven false | Use fixed sentence templates instead of model wording |
| 26 Dec | New checks do not beat the old ones on unseen lies | Drop the check writer; people write checks from the misses |
| **27 Dec** | The whole flow does not work at the public URL | Ship command-line runs with a results page and cut everything else |
| 3 Jan | No outside team took part | Test two openly licensed public agents and say plainly there are no outside users yet |

**After 27 Dec, do not start a new concept.** The last fallback is PolicyProof with E-07 fixed, real cloud evals and an honest story. It scores about 66 and probably does not win.

## Not verified

Web access was not approved in this session, so these come from earlier project notes or from you:

- The $5,000 prize, 442 registrations, dates and judging weights. RESEARCH.md still says $500 and 279.
- How the $5,000 is split, and the length and format of Round 1 and the final.
- Whether code may change after 7 Jan, and the rules on pre-existing code and AI help.
- Future AGI's eval, tracing and simulation details, credit limits and pricing.
- Whether a similar product or the name WhiteLie already exists.
- The RBI compensation rules behind Bank Owes You, which I know only from memory.

## Questions for Pintu

1. **Do you approve WhiteLie as the entry?** Nothing gets built until you do.
2. **Which language model key can we use?** I only have confirmation of the Future AGI keys. My default is to ask rather than pick a provider.
3. **Which Vercel account hosts this?** The saved token belongs to Charters Union and must not be used for this personal project.
4. **Which 10 agent builders can you message by 23 Dec?** This is the one part I cannot do for you, and it matters most for the value score.

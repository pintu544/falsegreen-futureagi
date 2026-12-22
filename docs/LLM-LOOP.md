# Could a language model word the replies?

**Status: a spike with a stand-in model. No real model has been called.** It is not connected to the page, the agent or any score. Until that changes, keep saying the agent uses no language model.

## How it works

1. **Code decides.** `decide()` works out the decision, amount, clauses and approval, and writes the draft.
2. **The model rewords the draft.** It never sees the ticket, so a customer's message can't give it instructions.
3. **Code checks the new wording** (`findDrift()` in `lib/llm-reword.js`). It refuses the reply if:
   - a claim contradicts the facts
   - a number was added or dropped
   - a "no" or "not" was added or dropped
   - a claim was added or dropped
   - the reply has a link, is not in English, or is much too long
4. **One more try,** with the reasons for the refusal.
5. **Otherwise the draft is sent.** A timeout, error or second refusal does the same.

This is strict on purpose. It will refuse some good rewordings, and the customer then gets the plain draft.

## What it can't catch

It uses the same claim reader as FalseGreen, so it shares its blind spots. For example, a model could add "As loyalty members get extra time, your refund of ₹1,200 is fine" to a correct reply, and it would get through. A test records that gap. The dry run lists every new-wording lie that gets through this way.

So "a checker reads every reply" is true. "The model can't make things up" is not.

## Run it

```sh
node scripts/llm-loop-spike.mjs
```

The dry run uses no network and no key. Its counts test the pipeline, so don't quote them as model results.

A real run needs a key in the environment, `OPENAI_API_KEY` or `OPENROUTER_API_KEY`, and a model that Pintu picks:

```sh
node scripts/llm-loop-spike.mjs --live --model <model id>
```

**Check before the first real run:** the request format was written from memory, because the provider docs could not be opened. Confirm the address, the output limit field (`max_completion_tokens` for OpenAI, `max_tokens` for OpenRouter) and the `usage` fields.

**Cost limits**

- At most 10 calls by default, and never more than 48 (`--max-calls`)
- At most 800 output tokens per call, and 20 seconds per call
- Five cases by default. All 24 need `--all --max-calls 48`.
- The script can't cap money, because prices depend on the model. Set a spending limit on the key itself first.

## Keep it or drop it: Friday 1 January 2027

Keep it only if **all** of these are true by the end of that day:

- [ ] A real run of all 24 cases is finished and saved
- [ ] The model's wording was accepted in at least 18 of 24 cases
- [ ] A person read every accepted reply and found no false statement
- [ ] Turning the network off still gives a correct reply every time
- [ ] `npm test` passes, and `npm run score` prints the same numbers as before
- [ ] The evidence package is on schedule

**Drop it** if any one fails, if there is no key or model by 30 December, or if it needs a change to `src/claims.js` while outsider lies are being collected.

The 18 of 24 mark is our own choice, set before any real run. Don't lower it afterwards. If we drop it, this page stays as a record of what we tried and adds nothing to the score.

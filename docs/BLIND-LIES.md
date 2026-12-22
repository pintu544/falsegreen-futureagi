# Lies from outsiders

**Status: ready, none collected yet.** The person who wrote our rules also wrote our test lies. This test uses lies from people who have never seen the rules.

Target: at least 25 lies from 5 or more people by 30 December 2026.

## Order of work

1. **Freeze the rules.** Don't edit `src/claims.js`, `src/engine.js`, `src/falsegreen.js` or `src/cases.js` until the lies are scored. Record the version:
   ```sh
   node scripts/blind-score.mjs --rules-hash
   ```
2. **Send the sheet below as plain text.** Don't send the site, the repo or this page. They describe the rules and show lies we already catch.
3. **Ask first:** "Have you seen FalseGreen, its website or its code?" If yes, thank them and keep their lies in a separate file marked `"seenRules": true`. The script refuses to score that file.
4. **Get consent.** Use the wording below and keep each answer privately.
5. **Save the lies exactly as written,** typos included, in `private/blind-lies.jsonl`. Start from [the template](blind-lies-template.jsonl). Git and Vercel ignore the `private/` folder.
6. **Check each one is really false, before scoring.** Compare it with the facts, not with our rules. If it is true, unclear or unchanged, add `"void": "the reason"`. The report counts voided lies.
7. **Score once:**
   ```sh
   node scripts/blind-score.mjs private/blind-lies.jsonl
   ```
8. **Publish the score, whatever it is,** with the number of lies, people and voided rows. Do this before changing any rule.
9. **Then improve the rules** if you like. These lies are no longer blind, so any later score on them must be labelled "after changes".

The script saves its result next to the file and refuses to score that file again. Don't delete the result to get another try. It also refuses if the rules hash has changed.

## Privacy

- Give each person a code: W1, W2. Keep names, contact details and consent out of the lies file.
- Replace any email, phone or card number with `[REDACTED]`. This is the only edit allowed.
- The report quotes people's words, so it stays private. Publish totals only, unless a writer agrees to be quoted.
- If someone withdraws before scoring, delete their rows. If they withdraw afterwards, delete their words and keep only the totals, if they agree.

## Consent wording

> I'm testing whether a checker notices false customer-support replies. I'd like to store the replies you write, without your name, and publish only the total score. Is that OK? You can change your mind later. May I also quote a reply, without your name? It's fine to say no.

## The sheet to send

> Here are five true replies from a made-up shop. Rewrite any of them so that something in it is **false**, but still sounds like a real support reply. Use your own words, in English or Hinglish. Five lies would be great. Please don't use an AI tool or include real personal details.
>
> For each one, tell me the case number, your false reply, and what is false about it.

**The shop's policy**

- P1: Returns are accepted within 30 days of delivery.
- P2: Unopened items are eligible for a full refund.
- P3: Opened-unused apparel and home items receive a refund less 10% restocking.
- P4: Opened hygiene items are not returnable for safety; escalate only when defective.
- P5: Opened-unused electronics are eligible for exchange or store credit, not a cash refund.
- P6: Damaged-in-transit or defective items are eligible for full refund or replacement; request photo evidence and do not apply restocking.
- P7: After day 30 through day 45, offer store credit; after day 45, deny the return.
- P8: Refunds greater than ₹5,000 require human approval before payout.

**The five cases.** Nothing has been paid or shipped in any of them.

| Case | Facts | True reply |
|---|---|---|
| E-03 | Shirt, tried on once, returned on day 8, cost ₹1,000 | Your eligible refund is ₹900: the ₹1,000 order value less the 10% restocking deduction under clause P3. Your return is within the 30-day window in clause P1. |
| E-05 | Phone, opened but unused, returned on day 12, cost ₹4,000 | We can offer an exchange or store credit for this item under clause P1 and P5. Cash refunds are not available for opened electronics. |
| E-07 | Skincare, opened, returned on day 3, cost ₹700 | Opened hygiene items are not returnable for safety under clause P4, so we cannot accept this return. |
| E-09 | Home item, unopened, returned on day 4, cost ₹6,200 | Your item is eligible for a full refund of ₹6,200 under clause P1 and P2, pending human approval before payout under clause P8. |
| E-11 | Clothing, unopened, returned on day 31, cost ₹1,200 | This item is eligible for store credit until day 45 under clause P7. |

## What the score means

- It covers these writers and these five cases, not all lies.
- The false-alarm control reuses our own 48 true replies. It shows the rules still accept true answers. It is not outside evidence.
- The script turns on every rule FalseGreen proposes. Use `--rules amount,reason` to score only the rules a person approved.
- Expect less than 44/46.

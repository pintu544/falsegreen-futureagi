# Outreach messages

Nothing here has been sent. Pintu sends each one by hand.

Before sending:

- Deploy the current version and open the link yourself. `SUBMISSION-PACK.md` says the live page is still the old one.
- Fill in `[name]`. In the email, also fill in `[one true line about what they built]`, or delete that sentence.
- Check the community's rules on asking for help or posting links.

## Short DM

> Hi [name], I'm testing whether the checks people run on support bots notice when a reply is false. Mine catch most of the lies I wrote myself, which doesn't prove much, so I need some from other people.
>
> Could you spare 10 minutes? Either write me 5 false support replies, or send 5 to 10 of your bot's answers with the facts behind them (nothing sensitive). I'll send you a private report of what got through, and I won't publish any of it without your written OK.
>
> If you're writing lies, please do that before you open the link, so my examples don't influence yours: https://falsegreen-futureagi.vercel.app

## Longer email

**Subject:** 10 minutes to help me break something?

> Hi [name],
>
> [One true line about what they built.]
>
> I built a demo returns bot that passed all 24 of its checks. Then I read the replies. In one made-up test case, a customer sends back opened skincare on day 3, and the bot told them they were outside the return period. Saying no was right, because opened skincare can't come back, but the reason was false. None of my checks had read the reply.
>
> So I made something that changes one fact in a correct reply and sees whether the checks notice. It works well on lies I wrote. I also wrote the rules that catch them, so I need lies from someone else.
>
> Could you give me 10 minutes on one of these?
>
> 1. Write 5 false replies. Here's a case: a customer opened a ₹1,000 shirt, didn't wear it, and returned it on time. They get ₹900 back, because there's a 10% restocking fee. Write what a bot might say that sounds fine but gets something wrong. Any wording, any language. Please do this before you open the link below, so my examples don't influence yours.
>
> 2. Send me 5 to 10 answers from your own bot, with the facts behind each one. Please leave out customer data and anything confidential. I'll send back a mixed set with some facts changed. You run your checks on it and tell me which ones they flagged. Sending the answers should take about 10 minutes. Running your checks is on top of that, and I can't guess how long it takes on your setup.
>
> Either way, you get a private report showing which lies got through. I won't publish your examples, your results or your name unless you say yes in writing.
>
> Here's the project: https://falsegreen-futureagi.vercel.app
>
> If it's not for you, no problem at all.
>
> Thanks,
> Pintu

## Discord or community post

> **Can you write a lie my checks won't catch?**
>
> My demo returns bot passed 24 of 24 checks. In one of those made-up cases, a customer sends back opened skincare on day 3, and the bot said they were too late. They weren't. Opened skincare just can't be returned, and nothing I had was reading the replies.
>
> I've since written rules that do read them. On 46 lies I worded myself, they missed 2. I wrote both the lies and the rules, so I'd like to see how they do on yours.
>
> If you have 10 minutes, pick one:
>
> • Write 5 false replies to this case: the customer opened a ₹1,000 shirt, didn't wear it, returned it on time, and gets ₹900 back after a 10% restocking fee. Make them sound believable. Please write them before opening the link.
> • If you run a support bot, send me 5 to 10 of its answers plus the facts behind them. No customer data. I'll change some facts and send the set back so you can see whether your own checks notice. Running them takes extra time on your side.
>
> DM me instead of replying here, so your examples stay private. You'll get a private report of what got through, and I won't publish anything without your written OK.
>
> https://falsegreen-futureagi.vercel.app

## When someone replies

- Save lies exactly as written, in a new set. Don't fix them, and don't add them to `src/heldout.js`, which is frozen.
- Score them before changing any rule. If you change a rule afterwards, report both scores.
- For bot answers, use `scripts/import.mjs` (steps in the README). Send `items.jsonl` and keep `key.jsonl` until their results are back.
- Get a separate written yes before using a quote, a result or a name.

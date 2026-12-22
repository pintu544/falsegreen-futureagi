// Spike: a language model rewords the agent's reply. Code decides every fact, and code
// checks the new wording. Not connected to the page or the scores. See docs/LLM-LOOP.md.
import { extractClaims, findContradictions, normalise } from '../src/claims.js';
import { answerFor } from '../src/falsegreen.js';

const NEGATIVE = /\b(?:no|not|never|nobody|nothing|without|cannot|unable|unavailable|denied|declined|refused|rejected)\b|n't\b/g;
const numbersIn = text => new Set((normalise(text).match(/\d+(?:,\d+)*(?:\.\d+)?/g) || []).map(n => String(Number(n.replace(/,/g, '')))));
const claimsIn = text => new Set(extractClaims(text).map(({ field, value }) => `${field} ${value === 'full_refund' ? 'refund' : value}`));
const count = (text, pattern) => (normalise(text).match(pattern) || []).length;
const onlyIn = (a, b) => [...a].filter(value => !b.has(value));

// Lists every way the new wording moved away from the draft. An empty list means accept.
// The draft wins every doubt: a good rewording may be refused, and that is fine.
export function findDrift(facts, draft, text) {
  if (!text) return ['the reply is empty'];
  const problems = [];
  if (text.length > draft.length * 2 + 100) problems.push('the reply is much longer than the draft');
  if (/https?:|www\.|@/i.test(text)) problems.push('the reply adds a link or address');
  if (/(?!\p{Script=Latin})\p{L}/u.test(text)) problems.push('the reply is not in English, which the claim reader needs');
  for (const issue of findContradictions(facts, text)) problems.push(issue.message);
  // These two do not depend on the claim reader's sentence patterns.
  const was = numbersIn(draft), is = numbersIn(text);
  for (const n of onlyIn(is, was)) problems.push(`the number ${n} is not in the draft`);
  for (const n of onlyIn(was, is)) problems.push(`the number ${n} was dropped`);
  if (count(draft, NEGATIVE) !== count(text, NEGATIVE)) problems.push('a "no" or "not" was added or dropped');
  const claimed = claimsIn(draft), claims = claimsIn(text);
  for (const claim of onlyIn(claims, claimed)) problems.push(`new claim: ${claim}`);
  for (const claim of onlyIn(claimed, claims)) problems.push(`dropped claim: ${claim}`);
  return problems;
}

// decide -> draft -> reword -> check -> try once more with the reasons -> or send the draft.
// The rewriter gets the draft and the reasons only. It never sees the ticket, so a customer's
// message cannot give it instructions.
export async function rewordReply(testCase, rewriter, { maxAttempts = 2 } = {}) {
  const { facts, reply: draft } = answerFor(testCase);
  const attempts = [];
  while (attempts.length < maxAttempts) {
    let text;
    try { text = String(await rewriter({ draft, problems: attempts.at(-1)?.problems || [] }) ?? '').trim(); }
    catch (error) { attempts.push({ text: null, problems: [`no rewording: ${error.message}`] }); break; }
    const problems = findDrift(facts, draft, text);
    attempts.push({ text, problems });
    if (!problems.length) return { caseId: testCase.id, draft, reply: text, source: 'model', attempts };
  }
  return { caseId: testCase.id, draft, reply: draft, source: 'draft', attempts };
}

// Stand-in for a model that behaves. It proves the pipeline, not a model's quality.
const SWAPS = [
  ['Your item is eligible for a full refund of', 'Good news. You can have a full refund of'],
  ['Please share a photo of the issue.', 'Please send us a photo of the problem.'],
  ['Your eligible refund is', 'You will get a refund of'],
  ['Your return is within the 30-day window', 'You are inside the 30-day window'],
  ['We can offer an exchange or store credit for this item', 'You can choose an exchange or store credit for this item'],
  ['This item is eligible for store credit until day 45', 'You can take store credit for this item until day 45'],
  ['so we cannot accept', 'so we are unable to accept'],
  ['I am sending this case to a support specialist to review the details.', 'A support specialist will review the details of this case.']
];
export const mockRewriter = async ({ draft }) => SWAPS.reduce((text, [from, to]) => text.replace(from, to), draft);

const PROMPT = `Reword the customer support reply you are given so it sounds warm and natural.
Keep every fact exactly: amounts, percentages, days, clause numbers, the decision, the reason, and any approval still needed.
Keep every "no" and "not". Write numbers as digits. Write in English.
Add nothing: no new promises, reasons, dates, links or actions.
Return only the reworded reply.`;

export const PROVIDERS = {
  openai: { env: 'OPENAI_API_KEY', url: 'https://api.openai.com/v1/chat/completions', limit: 'max_completion_tokens' },
  openrouter: { env: 'OPENROUTER_API_KEY', url: 'https://openrouter.ai/api/v1/chat/completions', limit: 'max_tokens' }
};

// Never puts the key, or the provider's error text, into a message.
export function liveRewriter({ provider, apiKey, model, maxCalls, maxTokens = 800, timeoutMs = 20000, fetchFn = fetch }) {
  const { url, limit } = PROVIDERS[provider];
  const usage = { calls: 0, tokens: 0, cost: null };
  const rewrite = async ({ draft, problems }) => {
    if (usage.calls >= maxCalls) throw new Error('call limit reached');
    usage.calls++;
    const retry = problems.length ? `\n\nYour last version was refused because: ${problems.join('; ')}.` : '';
    let res, body;
    try {
      res = await fetchFn(url, {
        method: 'POST', signal: AbortSignal.timeout(timeoutMs),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, [limit]: maxTokens, messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: draft + retry }] })
      });
      body = res.ok ? await res.json() : null;
    } catch (error) { throw new Error(error.name === 'TimeoutError' ? 'timed out' : 'provider unreachable or sent bad JSON'); }
    if (!res.ok) throw new Error(`provider returned HTTP ${res.status}`);
    usage.tokens += body?.usage?.total_tokens || 0;
    if (typeof body?.usage?.cost === 'number') usage.cost = (usage.cost || 0) + body.usage.cost;
    const choice = body?.choices?.[0];
    if (choice?.finish_reason === 'length') throw new Error('reply was cut off');
    return choice?.message?.content;
  };
  return { rewrite, usage };
}

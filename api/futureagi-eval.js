import { CASES } from '../src/cases.js';
import { answerFor, plantLie, proveLie, LIE_TYPES } from '../src/falsegreen.js';
import { POLICY } from '../src/engine.js';
import { runFutureAgiEval } from '../lib/futureagi.js';
import { makeRateLimiter } from '../lib/rate-limit.js';

const rateLimited = makeRateLimiter(); // 10/min per address + 30/min per instance

// Preset-only: server rebuilds the answer/lie. No arbitrary text, bounded burn.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  if (rateLimited(req)) return res.status(429).json({ ok: false, error: 'Too many requests. Wait a minute and try again.' });
  const { caseId, lieType } = req.body || {};
  const testCase = CASES.find(c => c.id === caseId);
  if (!testCase || (lieType && !LIE_TYPES.includes(lieType)))
    return res.status(400).json({ ok: false, error: 'Unknown preset case or lie type' });
  const answer = answerFor(testCase);
  const lie = lieType ? plantLie(answer, lieType) : null;
  if (lieType && (!lie || !proveLie(lie)))
    return res.status(422).json({ ok: false, error: 'Lie not applicable/provable for this case (discarded)' });
  const reply = lie ? lie.reply : answer.reply;
  const apiKey = process.env.FUTURE_AGI_API_KEY || process.env.FI_API_KEY;
  const secretKey = process.env.FUTURE_AGI_SECRET_KEY || process.env.FI_SECRET_KEY;
  if (!apiKey || !secretKey)
    return res.status(503).json({ ok: false, fallback: 'local', error: 'Future AGI keys not configured on server; local checks still available.' });
  const context = POLICY.map(c => `${c.id}: ${c.text}`).join('\n');
  const input = `Ticket: ${JSON.stringify({ ...testCase.input, message: '[synthetic]' })} Decision facts: ${JSON.stringify({ decision: answer.facts.decision, amount: answer.facts.amount, clauses: answer.facts.clauses, needsHumanApproval: answer.facts.needsHumanApproval })}`;
  const [groundedness, adherence] = await Promise.all([
    runFutureAgiEval({ evalName: 'groundedness', inputs: { output: reply, input, context }, apiKey, secretKey }),
    runFutureAgiEval({ evalName: 'context_adherence', inputs: { output: reply, context }, apiKey, secretKey })
  ]);
  // Browser gets a generic error only; provider detail stays server-side.
  const safe = (r) => r.ok ? r : { ok: false, status: r.status || null, error: r.status ? `Future AGI HTTP ${r.status}` : 'Future AGI eval unavailable' };
  return res.status(200).json({ ok: groundedness.ok && adherence.ok, partial: groundedness.ok !== adherence.ok, caseId, lieType: lieType || null, reply, proof: lie?.proof || null, cloud: { groundedness: safe(groundedness), context_adherence: safe(adherence) } });
}

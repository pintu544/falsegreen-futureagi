import { createHash } from 'node:crypto';
export const EVAL_URL = 'https://api.futureagi.com/sdk/api/v1/new-eval/';
export function idempotencyKey(payload) {
  return 'falsegreen-' + createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 48);
}
export function evalPayload(evalName, inputs) {
  return { eval_name: evalName, inputs, model: 'turing_flash' };
}
export function parseEvalResponse(body) {
  const item = body?.result?.[0]?.evaluations?.[0] || body?.result?.evaluations?.[0] || body?.evaluations?.[0] || {};
  return {
    name: item.name || null,
    output: item.output ?? null,
    outputType: item.output_type || null,
    reason: item.reason || null,
    evalId: item.eval_id || null,
    status: item.status || (item.eval_id ? 'completed' : null)
  };
}
export async function runFutureAgiEval({ evalName, inputs, apiKey, secretKey, fetchFn = fetch, timeoutMs = 30000 }) {
  const payload = evalPayload(evalName, inputs);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(EVAL_URL, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'X-Api-Key': apiKey, 'X-Secret-Key': secretKey, 'Idempotency-Key': idempotencyKey(payload) },
      body: JSON.stringify(payload)
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      // Keep provider detail for local evidence scripts, but never let a key
      // the provider echoes back reach a file, log, or browser.
      let error = String(body?.code || body?.detail || `Future AGI HTTP ${res.status}`);
      for (const key of [apiKey, secretKey]) if (key) error = error.replaceAll(key, '[REDACTED]');
      return { ok: false, status: res.status, error };
    }
    return { ok: true, ...parseEvalResponse(body) };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'Future AGI eval timed out' : 'Future AGI eval unreachable' };
  } finally { clearTimeout(timer); }
}

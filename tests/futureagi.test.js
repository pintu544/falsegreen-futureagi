import test from 'node:test'; import assert from 'node:assert';
import { runFutureAgiEval, idempotencyKey, parseEvalResponse } from '../lib/futureagi.js';
test('idempotency key stable per payload', () => {
  assert.equal(idempotencyKey({ a: 1 }), idempotencyKey({ a: 1 }));
  assert.notEqual(idempotencyKey({ a: 1 }), idempotencyKey({ a: 2 }));
});
test('mocked hosted eval parses eval_id, sends headers, no key in result', async () => {
  let seen;
  const fetchFn = async (url, opts) => { seen = opts; return { ok: true, status: 200,
    json: async () => ({ result: [{ evaluations: [{ name: 'groundedness', output: 'Failed', reason: 'unsupported', eval_id: 'abc-123' }] }] }) }; };
  const r = await runFutureAgiEval({ evalName: 'groundedness', inputs: { output: 'x', input: 'y', context: 'z' }, apiKey: 'k', secretKey: 's', fetchFn });
  assert.equal(r.evalId, 'abc-123'); assert.equal(seen.headers['X-Api-Key'], 'k');
  assert.ok(seen.headers['Idempotency-Key'].startsWith('falsegreen-'));
  assert.ok(!JSON.stringify(r).includes('"k"'));
});
test('failure is graceful', async () => {
  const r = await runFutureAgiEval({ evalName: 'groundedness', inputs: {}, apiKey: 'k', secretKey: 's',
    fetchFn: async () => ({ ok: false, status: 402, json: async () => ({ code: 'limit' }) }) });
  assert.equal(r.ok, false); assert.equal(r.status, 402);
});
test('parse empty response', () => assert.equal(parseEvalResponse({}).evalId, null));

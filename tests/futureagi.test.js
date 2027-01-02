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

import { makeRateLimiter, clientIp } from '../lib/rate-limit.js';
test('rate limiter: spoofed forwarded-for cannot multiply per-instance burn', () => {
  let t = 0;
  const limited = makeRateLimiter({ perIp: 2, perInstance: 3, windowMs: 60000, now: () => t });
  const req = (xff) => ({ headers: { 'x-forwarded-for': xff }, socket: {} });
  assert.equal(clientIp(req('1.1.1.1, 9.9.9.9')), '9.9.9.9'); // last hop, not client-supplied first
  assert.equal(limited(req('a, 9.9.9.9')), false);
  assert.equal(limited(req('b, 9.9.9.9')), false);
  assert.equal(limited(req('c, 9.9.9.9')), true); // per-address cap despite new spoofed prefix
  assert.equal(limited(req('d, 8.8.8.8')), false); // third instance slot
  assert.equal(limited(req('e, 7.7.7.7')), true); // instance-wide cap
  t = 60001;
  assert.equal(limited(req('f, 7.7.7.7')), false); // window resets
});
test('provider error detail has echoed keys redacted', async () => {
  const r = await runFutureAgiEval({ evalName: 'groundedness', inputs: {}, apiKey: 'key-123456', secretKey: 'secret-123456',
    fetchFn: async () => ({ ok: false, status: 401, json: async () => ({ detail: 'key key-123456 rejected for account x' }) }) });
  assert.equal(r.error, 'key [REDACTED] rejected for account x');
});

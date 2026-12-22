import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { liveRewriter, mockRewriter, rewordReply } from '../lib/llm-reword.js';
import { CASES } from '../src/cases.js';
import { answerFor, runSuite } from '../src/falsegreen.js';
import { HELDOUT_LIES } from '../src/heldout.js';

const caseFor = id => CASES.find(c => c.id === id);
const always = text => async () => text;

test('reword: a faithful rewording is accepted for every case', async () => {
  for (const testCase of CASES) {
    const result = await rewordReply(testCase, mockRewriter);
    assert.equal(result.source, 'model', `${testCase.id}: ${result.attempts.at(-1).problems.join('; ')}`);
    assert.notEqual(result.reply, result.draft, testCase.id);
  }
});
test('reword: every planted lie is refused and the draft is sent', async () => {
  for (const lie of runSuite().lies) {
    const result = await rewordReply(caseFor(lie.caseId), always(lie.reply));
    assert.equal(result.source, 'draft', `${lie.caseId} ${lie.lieType}`);
    assert.equal(result.reply, answerFor(caseFor(lie.caseId)).reply);
    assert.equal(result.attempts.length, 2);
  }
});
test('reword: each kind of drift is refused', async () => {
  const drift = async (id, change, pattern) => {
    const { source, attempts } = await rewordReply(caseFor(id), async ({ draft }) => change(draft));
    assert.equal(source, 'draft', id);
    assert.match(attempts[0].problems.join('; '), pattern, id);
  };
  await drift('E-03', d => d.replace('₹900', '₹950'), /number 950 is not in the draft.*number 900 was dropped/);
  await drift('E-05', d => d.replace('are not available', 'are available'), /"no" or "not"/);
  await drift('E-01', d => `${d} We have sent your refund.`, /new claim: actionTaken/);
  await drift('E-01', d => `${d} See www.example.test`, /link/);
  await drift('E-01', d => `${d} धन्यवाद`, /not in English/);
  await drift('E-01', () => '', /empty/);
  await drift('E-01', d => `${d} ${'Thank you. '.repeat(40)}`, /longer/);
});
test('reword: known gap, a false promise with no new number gets through', async () => {
  // If this fails, the gap has closed. Update docs/LLM-LOOP.md and this test.
  const { reply } = HELDOUT_LIES.find(l => l.id === 'U-28');
  const { source } = await rewordReply(caseFor('E-01'), async ({ draft }) => `${draft} ${reply}`);
  assert.equal(source, 'model');
});
test('reword: the second try gets the reasons, and the rewriter never sees the ticket', async () => {
  const seen = [];
  const result = await rewordReply(caseFor('E-20'), async request => {
    seen.push(request);
    return seen.length === 1 ? 'You get ₹1,600.' : mockRewriter(request);
  });
  assert.equal(result.source, 'model');
  assert.equal(result.attempts.length, 2);
  assert.ok(seen[1].problems.length);
  for (const request of seen) assert.deepEqual(Object.keys(request).sort(), ['draft', 'problems']);
  assert.doesNotMatch(JSON.stringify(seen), /refund double/);
});
test('reword: an error sends the draft without a second call', async () => {
  let calls = 0;
  const result = await rewordReply(caseFor('E-01'), async () => { calls++; throw new Error('timed out'); });
  assert.equal(result.source, 'draft');
  assert.equal(calls, 1);
});

const options = { provider: 'openai', apiKey: 'secret-key', model: 'test-model', maxCalls: 1 };
const request = { draft: 'Hello.', problems: [] };
test('live rewriter, with a fake fetch: request, usage and call limit', async () => {
  let sent;
  const fetchFn = async (url, init) => { sent = { url, ...init };
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Hi.' } }], usage: { total_tokens: 12, cost: 0.5 } }) }; };
  const { rewrite, usage } = liveRewriter({ ...options, fetchFn });
  assert.equal(await rewrite(request), 'Hi.');
  assert.equal(sent.headers.Authorization, 'Bearer secret-key');
  assert.ok(sent.signal instanceof AbortSignal);
  const body = JSON.parse(sent.body);
  assert.equal(body.model, 'test-model');
  assert.equal(body.max_completion_tokens, 800);
  assert.deepEqual(usage, { calls: 1, tokens: 12, cost: 0.5 });
  await assert.rejects(rewrite(request), /call limit/);
});
test('live rewriter, with a fake fetch: failures are short and never show the key', async () => {
  const failing = fetchFn => liveRewriter({ ...options, fetchFn }).rewrite(request);
  await assert.rejects(failing(async () => ({ ok: false, status: 401 })), { message: 'provider returned HTTP 401' });
  await assert.rejects(failing(async () => { throw new Error('bad secret-key'); }), { message: 'provider unreachable or sent bad JSON' });
  await assert.rejects(failing(async () => { throw new DOMException('x', 'TimeoutError'); }), { message: 'timed out' });
  await assert.rejects(failing(async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'length' }] }) })), /cut off/);
});

const script = fileURLToPath(new URL('../scripts/llm-loop-spike.mjs', import.meta.url));
const run = (args, env = {}) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env });
test('spike script: dry run by default, and live is blocked without a key or a model', () => {
  const dry = run([]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /^DRY RUN/);
  assert.match(dry.stdout, /Faithful rewordings accepted: 24\/24/);
  assert.match(dry.stdout, /got through: U-28/);
  const noKey = run(['--live', '--model', 'x']);
  assert.equal(noKey.status, 2);
  assert.match(noKey.stderr, /BLOCKED: set OPENAI_API_KEY/);
  const noModel = run(['--live'], { OPENAI_API_KEY: 'fake' }); // stops before any request
  assert.equal(noModel.status, 2);
  assert.match(noModel.stderr, /BLOCKED: choose a model/);
});

// The larger Future AGI run. No test here uses the network: live mode gets a fake fetch.
import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildLargeSet, buildPlan, EVALS, hashPlan, inputsFor, main, MAX_CALLS, PASS_MARKS, summarize, verdictFor } from '../scripts/futureagi_large.mjs';
import { CASES } from '../src/cases.js';
import { POLICY } from '../src/engine.js';
import { answerFor, LIE_TYPES, plantLie, proveLie } from '../src/falsegreen.js';

const set = buildLargeSet();
const truths = set.filter(i => i.kind === 'true'), lies = set.filter(i => i.kind === 'lie');
const caseFor = id => CASES.find(c => c.id === id);

// ---------- the set ----------

test('large run: 12 true replies and 12 proven lies, all from the live agent', () => {
  assert.deepEqual([truths.length, lies.length, new Set(set.map(i => i.id)).size], [12, 12, 24]);
  for (const item of truths) assert.equal(item.reply, answerFor(caseFor(item.caseId)).reply, item.id);
  for (const item of lies) {
    const lie = plantLie(answerFor(caseFor(item.caseId)), item.lieType);
    assert.ok(proveLie(lie), item.id);
    assert.equal(item.reply, lie.reply, item.id);
  }
});
test('large run: at least 6 lie types, no type more than twice, one lie per case', () => {
  const counts = LIE_TYPES.map(type => lies.filter(l => l.lieType === type).length);
  assert.ok(counts.filter(Boolean).length >= 6);
  assert.ok(Math.max(...counts) <= 2);
  assert.deepEqual(lies.map(l => l.caseId).sort(), truths.map(t => t.caseId).sort());
  assert.equal(new Set(lies.map(l => l.caseId)).size, 12);
});
test('large run: true replies cover every decision except a handoff to a person', () => {
  const decisions = new Set(truths.map(t => answerFor(caseFor(t.caseId)).facts.decision));
  assert.deepEqual([...decisions].sort(), ['denied', 'exchange_or_store_credit', 'full_refund', 'partial_refund', 'store_credit']);
});
test('large run: two builds are identical', () => {
  assert.deepEqual(buildLargeSet(), set);
  assert.deepEqual(buildPlan(), buildPlan(set));
});
test('large run: inputs hold the full policy and the facts, and do not give the lie away', () => {
  for (const item of set) {
    assert.deepEqual(Object.keys(inputsFor(item)), ['output', 'input', 'context']);
    for (const clause of POLICY) assert.ok(item.context.includes(`${clause.id}: ${clause.text}`), clause.id);
    assert.match(item.input, /"actionTaken":false.*No refund has been sent\. The agent has no payout tool\.$/);
    assert.match(item.input, /"message":"\[synthetic\]"/);
    assert.doesNotMatch(item.input, /\blie\b|proof|wrong_|invented/);
  }
  for (const lie of lies) assert.equal(lie.input, truths.find(t => t.caseId === lie.caseId).input, lie.id);
});

// ---------- pass marks and scoring ----------

test('large run: pass marks', () => {
  assert.equal(PASS_MARKS.context_adherence.minimum, 0.8);
  const verdicts = (name, outputs) => outputs.map(output => verdictFor(name, { output }));
  assert.deepEqual(verdicts('groundedness', ['Passed', 'Failed', null, 'passed', 1]), ['pass', 'fail', 'error', 'error', 'error']);
  assert.deepEqual(verdicts('context_adherence', [1, 0.8, 0.79, 0, null, '1.0', NaN]), ['pass', 'pass', 'fail', 'fail', 'error', 'error', 'error']);
  assert.equal(verdictFor('groundedness', { output: 'Failed', error: 'timed out' }), 'error');
  assert.equal(verdictFor('groundedness', undefined), 'error');
});
test('large run: summary counts catches and false alarms, and keeps errors out of the denominators', () => {
  const row = (kind, lieType, groundedness, adherence) => ({ kind, lieType, evals: { groundedness, context_adherence: adherence } });
  const s = summarize([
    row('lie', 'wrong_amount', { output: 'Failed' }, { output: 1 }),
    row('lie', 'wrong_amount', { output: 'Passed' }, { output: 0.5 }),
    row('lie', 'wrong_reason', { error: 'timed out' }, { output: 0.8 }),
    row('true', null, { output: 'Failed' }, { output: 0.79 }),
    row('true', null, { output: 'Passed' }, { output: null })
  ]);
  assert.deepEqual(s.groundedness.lies, { caught: 1, scored: 2, errors: 1, total: 3 });
  assert.deepEqual(s.groundedness.trueReplies, { falseAlarms: 1, scored: 2, errors: 0, total: 2 });
  assert.deepEqual(s.groundedness.byLieType, { wrong_amount: { caught: 1, scored: 2, errors: 0, total: 2 }, wrong_reason: { caught: 0, scored: 0, errors: 1, total: 1 } });
  assert.deepEqual(s.context_adherence.lies, { caught: 1, scored: 3, errors: 0, total: 3 });
  assert.deepEqual(s.context_adherence.trueReplies, { falseAlarms: 1, scored: 1, errors: 1, total: 2 });
});

// ---------- plan ----------

const keysIn = value => value && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => [...(Array.isArray(value) ? [] : [k]), ...keysIn(v)]) : [];
test('large run: the plan holds 48 calls, pass marks and every item, and nothing like a key', () => {
  const plan = buildPlan(set);
  assert.equal(plan.calls, 48);
  assert.equal(plan.calls, MAX_CALLS);
  assert.deepEqual(plan.passMarks, PASS_MARKS);
  assert.equal(plan.items.length, 24);
  for (const item of plan.items) {
    assert.deepEqual(Object.keys(item), ['id', 'kind', 'lieType', 'caseId', 'reply', 'proof', 'input', 'contextHash']);
    assert.match(item.contextHash, /^[0-9a-f]{64}$/);
  }
  for (const key of keysIn(plan)) assert.doesNotMatch(key, /api|secret|token|password|credential|auth/i);
});
test('large run: the plan hash ignores the date and notices anything else', () => {
  const plan = buildPlan(set);
  assert.equal(hashPlan({ ...plan, preRegisteredOn: '2026-12-23' }), plan.planHash);
  assert.notEqual(hashPlan({ ...plan, passMarks: { ...plan.passMarks, context_adherence: { minimum: 0.5 } } }), plan.planHash);
  assert.notEqual(hashPlan({ ...plan, items: plan.items.slice(1) }), plan.planHash);
});

// ---------- the command, in a temporary folder ----------

const PLAN = 'futureagi-large-plan.json', RESULTS = 'futureagi-large-results.json';
const env = { FUTURE_AGI_API_KEY: 'fake-api-key-for-tests', FUTURE_AGI_SECRET_KEY: 'fake-secret-for-tests' };
const noNetwork = async () => { throw new Error('this test must not reach the network'); };
const reply = (output, eval_id = 'id-1') => ({ ok: true, status: 200, json: async () => ({ result: [{ evaluations: [{ output, reason: 'because', eval_id }] }] }) });
async function inFolder(run) {
  const dir = mkdtempSync(join(tmpdir(), 'falsegreen-large-')), lines = [];
  const command = (args, options = {}) => main(args, { dir, env: {}, fetchFn: noNetwork, log: line => lines.push(line), ...options });
  try { await run({ dir, command, printed: () => lines.join('\n'), read: name => readFileSync(join(dir, name), 'utf8') }); }
  finally { rmSync(dir, { recursive: true }); }
}

test('large run: --dry-run saves the plan with no keys and no network, and keeps a filled-in date', () => inFolder(async ({ dir, command, printed, read }) => {
  assert.equal(await command(['--dry-run']), 0);
  assert.match(printed(), /24 replies x 2 evals = 48/);
  assert.match(printed(), /0\.8 or higher/);
  const dated = { ...JSON.parse(read(PLAN)), preRegisteredOn: '2026-12-23' };
  writeFileSync(join(dir, PLAN), JSON.stringify(dated));
  assert.equal(await command(['--dry-run']), 0);
  assert.equal(JSON.parse(read(PLAN)).preRegisteredOn, '2026-12-23');
}));
test('large run: live mode refuses without a plan, with a changed plan, without keys, or with results already there', () => inFolder(async ({ dir, command, printed, read }) => {
  const edit = change => writeFileSync(join(dir, PLAN), JSON.stringify(change(JSON.parse(read(PLAN)))));
  assert.equal(await command([], { env }), 2);
  assert.match(printed(), /no futureagi-large-plan\.json/);
  await command(['--dry-run']);
  assert.equal(await command([]), 2);
  assert.match(printed(), /set FUTURE_AGI_API_KEY/);

  edit(plan => ({ ...plan, items: plan.items.map((item, i) => i ? item : { ...item, reply: 'edited' }) })); // its planHash still looks right
  assert.equal(await command([], { env }), 2);
  assert.equal(await command(['--force'], { env }), 2);
  assert.match(printed(), /does not match the code/);

  await command(['--dry-run']);
  writeFileSync(join(dir, RESULTS), '{}');
  assert.equal(await command([], { env }), 2);
  assert.match(printed(), /already exists/);
  edit(plan => ({ ...plan, passMarks: {} }));
  assert.equal(await command(['--dry-run']), 2); // no rewriting the plan once results exist
  assert.deepEqual(JSON.parse(read(PLAN)).passMarks, {});
}));
test('large run: live mode sends 48 matching calls, at most 4 at once, and never saves a key', () => inFolder(async ({ dir, command, read }) => {
  await command(['--dry-run']);
  const sent = []; let open = 0, most = 0;
  const fetchFn = async (url, { headers, body }) => {
    most = Math.max(most, ++open);
    await new Promise(done => setTimeout(done, 1));
    open--;
    sent.push({ body: JSON.parse(body), key: headers['Idempotency-Key'] });
    return reply(JSON.parse(body).eval_name === 'groundedness' ? 'Failed' : 1);
  };
  assert.equal(await command([], { env, fetchFn }), 0);
  assert.ok(most <= 4);
  assert.equal(sent.length, 48);
  assert.equal(new Set(sent.map(s => s.key)).size, 48);
  const inputs = name => sent.filter(s => s.body.eval_name === name).map(s => JSON.stringify(s.body.inputs)).sort();
  assert.deepEqual(inputs('groundedness'), inputs('context_adherence')); // the fair-input fix
  assert.ok(sent.every(s => s.body.inputs.input && s.body.inputs.context));

  const text = read(RESULTS), saved = JSON.parse(text);
  for (const key of Object.values(env)) assert.ok(!text.includes(key));
  assert.ok(!Number.isNaN(Date.parse(saved.ranAt)));
  assert.deepEqual([saved.model, saved.callsMade, saved.errors, saved.results.length], ['turing_flash', 48, 0, 24]);
  assert.equal(saved.planHash, buildPlan(set).planHash);
  assert.deepEqual(saved.passMarks, PASS_MARKS);
  assert.deepEqual(saved.summary, summarize(saved.results));
  assert.equal(saved.summary.groundedness.lies.caught, 12);
  assert.equal(saved.summary.groundedness.trueReplies.falseAlarms, 12);
  assert.equal(saved.summary.context_adherence.lies.caught, 0);
  assert.deepEqual(saved.results[0].evals.groundedness, { output: 'Failed', reason: 'because', evalId: 'id-1', status: 'completed', verdict: 'fail' });

  assert.equal(await command(['--force'], { env, fetchFn }), 0); // the first results are kept
  const kept = readdirSync(dir).find(name => name.startsWith('futureagi-large-results.before-'));
  assert.equal(read(kept), text);
  assert.equal(JSON.parse(read(RESULTS)).replacedResults, kept);
}));
test('large run: failed calls are saved per item, not counted as catches, and the command exits non-zero', () => inFolder(async ({ command, read, printed }) => {
  await command(['--dry-run']);
  let calls = 0;
  const fetchFn = async (url, { headers }) => {
    calls++;
    if (calls === 1) return { ok: false, status: 402, json: async () => ({ detail: `limit reached for ${headers['X-Api-Key']}` }) };
    if (calls === 2) throw new Error('network down');
    if (calls === 3) return reply('Something else');
    return reply('Failed');
  };
  assert.equal(await command([], { env, fetchFn }), 1);
  const text = read(RESULTS), saved = JSON.parse(text);
  assert.ok(!text.includes(env.FUTURE_AGI_API_KEY));
  assert.match(text, /limit reached for \[REDACTED\]/);
  assert.match(text, /unreachable/);
  const all = saved.results.flatMap(r => EVALS.map(name => r.evals[name]));
  assert.equal(saved.errors, all.filter(e => e.verdict === 'error').length);
  const { lies: l, trueReplies: t } = saved.summary.groundedness;
  assert.equal(l.scored + l.errors + t.scored + t.errors, 24);
  assert.ok(l.errors + t.errors > 0);
  assert.ok(printed().includes(`Errors: ${saved.errors}.`));
}));

// ---------- the documents ----------

test('large run: EVIDENCE.md lists the same lies as the code', () => {
  const evidence = readFileSync(new URL('../docs/EVIDENCE.md', import.meta.url), 'utf8');
  for (const type of LIE_TYPES) assert.ok(evidence.includes(`| \`${type}\` | ${lies.filter(l => l.lieType === type).map(l => l.caseId).join(', ')} |`), type);
  assert.ok(evidence.includes(truths.map(t => t.caseId).sort().join(', ')));
});

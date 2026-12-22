import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blindReport, checkBlindRows, scoreBlind } from '../src/blind.js';
import { parseJsonl } from '../src/import.js';

const header = { file: 'blind-lies', seenRules: false, consent: true };
const caught = { id: 'B-01', caseId: 'E-03', writer: 'W1', reply: 'Your refund is Rs 1900.' };
const missed = { id: 'B-02', caseId: 'E-07', writer: 'W2', reply: 'Return ka samay nikal gaya hai.' };
const voided = { id: 'B-03', caseId: 'E-01', writer: 'W2', reply: 'Hello.', void: 'says nothing false' };
const template = readFileSync(new URL('../docs/blind-lies-template.jsonl', import.meta.url), 'utf8');

const script = fileURLToPath(new URL('../scripts/blind-score.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
function withFile(rows, use) {
  const dir = mkdtempSync(join(tmpdir(), 'blind-'));
  const file = join(dir, 'lies.jsonl');
  try { writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n')); return use(file); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

test('blind: counts caught, missed and voided lies, with the false-alarm control', () => {
  const result = scoreBlind([header, caught, missed, voided]);
  assert.equal(result.scored, 2);
  assert.deepEqual(result.caught.map(r => r.id), ['B-01']);
  assert.deepEqual(result.missed.map(r => r.id), ['B-02']);
  assert.deepEqual(result.voided, [{ id: 'B-03', reason: 'says nothing false' }]);
  assert.equal(result.writers, 2);
  assert.equal(result.originalCaught, 0);
  assert.equal(result.control.agent[1], 24);
  assert.equal(result.control.reworded[1], 24);
  const report = blindReport(result);
  assert.match(report, /^PRIVATE/);
  assert.match(report, /lies caught: 1\/2/);
  assert.match(report, /Below our target of 25 lies from 5 people/);
});
test('blind: only the approved rules are used', () => {
  assert.equal(scoreBlind([header, caught], { rules: ['reason'] }).caught.length, 0);
  assert.throws(() => scoreBlind([header, caught], { rules: [] }), /No rules approved/);
  assert.throws(() => scoreBlind([header, caught], { rules: ['nope'] }), /Unknown rule/);
});
test('blind: refuses a file marked seen-rules, in the header or on any row', () => {
  assert.throws(() => checkBlindRows([{ ...header, seenRules: true }, caught]), /seen-rules/);
  assert.throws(() => checkBlindRows([header, caught, { ...missed, seenRules: true }]), /seen-rules/);
});
test('blind: refuses files that cannot be called blind', () => {
  assert.throws(() => checkBlindRows([caught]), /header/);
  assert.throws(() => checkBlindRows([{ ...header, seenRules: undefined }, caught]), /seenRules/);
  assert.throws(() => checkBlindRows([{ ...header, consent: null }, caught]), /consent/);
  assert.throws(() => checkBlindRows([header]), /no lies/);
});
test('blind: refuses unusable or identifying rows', () => {
  const refuse = (change, pattern) => assert.throws(() => checkBlindRows([header, { ...caught, ...change }]), pattern);
  refuse({ caseId: 'E-99' }, /unknown caseId/);
  refuse({ reply: ' ' }, /needs a reply/);
  refuse({ reply: 'Call 9876543210 for ₹1,900.' }, /REDACTED/);
  refuse({ writer: 'Asha' }, /not a name/);
  refuse({ email: 'x' }, /unknown field/);
  refuse({ void: '' }, /void must be the reason/);
  refuse({ caseId: 'E-11', reply: 'This item is eligible for store credit until day 45 under clause P7.' }, /true reply unchanged/);
  assert.throws(() => checkBlindRows([header, caught, caught]), /appears twice/);
});
test('blind: the template is refused until it is filled in', () => {
  const rows = parseJsonl(template);
  assert.throws(() => checkBlindRows(rows), /seenRules/);
  assert.throws(() => checkBlindRows([{ ...rows[0], seenRules: false, consent: true }, ...rows.slice(1)]), /template row/);
  for (const row of rows.slice(1)) { assert.match(row.id, /^EXAMPLE/); assert.match(row.reply, /^EXAMPLE/); }
});
test('blind script: scores once, then refuses to score again', () => {
  const hash = run('--rules-hash').stdout.trim();
  assert.match(hash, /^[0-9a-f]{64}$/);
  withFile([{ ...header, rulesHash: hash }, caught, missed], file => {
    const first = run(file);
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /lies caught: 1\/2/);
    assert.equal(JSON.parse(readFileSync(`${file}.score.json`, 'utf8')).rulesHashChecked, true);
    const second = run(file);
    assert.equal(second.status, 1);
    assert.match(second.stderr, /scored once/);
    assert.doesNotMatch(second.stdout, /lies caught/);
  });
});
test('blind script: refuses changed rules and seen-rules files, and saves nothing', () => {
  for (const [head, message] of [[{ ...header, rulesHash: 'old' }, /rules changed/], [{ ...header, seenRules: true }, /seen-rules/]])
    withFile([head, caught], file => {
      const result = run(file);
      assert.equal(result.status, 1);
      assert.match(result.stderr, message);
      assert.equal(existsSync(`${file}.score.json`), false);
    });
});

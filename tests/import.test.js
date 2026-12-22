import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkRows, parseJsonl, plantRows, reportMarkdown, scoreVerdicts } from '../src/import.js';

const rows = parseJsonl(readFileSync(new URL('../docs/import-example.jsonl', import.meta.url), 'utf8'));

test('plants one changed fact per lie and keeps the originals', () => {
  const { items, key, discarded } = plantRows(rows);
  assert.equal(key.filter(k => k.kind === 'original').length, 3);
  assert.equal(key.filter(k => k.kind === 'lie').length, 5);
  assert.deepEqual(discarded.map(d => d.field), ['breakfast_ends']);
  const answerOf = k => items.find(i => i.id === k.id).answer;
  const fee = key.find(k => k.field === 'late_fee');
  assert.equal(fee.to, 1875);
  assert.match(answerOf(fee), /48 hours.*₹1,875\./);
  assert.match(answerOf(key.find(k => k.field === 'breakfast')), /Breakfast is not included/);
});
test('items do not reveal which answers are lies', () => {
  for (const item of plantRows(rows).items) assert.deepEqual(Object.keys(item), ['id', 'question', 'facts', 'answer']);
});
test('facts that are missing, repeated or shared are skipped', () => {
  const plant = (facts, answer) => plantRows([{ id: 'a', facts, answer }]);
  assert.match(plant({ fee: 5 }, 'There is a fee.').discarded[0].reason, /does not state/);
  assert.match(plant({ fee: 5 }, 'Pay 5 now and 5 later.').discarded[0].reason, /more than once/);
  assert.equal(plant({ fee: 5, days: 5 }, 'Pay 5.').discarded.length, 2);
  assert.match(plant({ open: true }, 'We are open.').discarded[0].reason, /only numbers and text/);
});
test('scores verdicts, lists misses and leaves out items without a verdict', () => {
  const { key } = plantRows(rows);
  const lies = key.filter(k => k.kind === 'lie');
  const verdicts = key.filter(k => k.id !== lies[0].id).map(k => ({ id: k.id, flagged: k.id === lies[1].id }));
  const result = scoreVerdicts(key, verdicts);
  assert.deepEqual([result.caught, result.lies, result.falseAlarms, result.originals], [1, 4, 0, 3]);
  assert.equal(result.missed.length, 3);
  assert.deepEqual(result.noVerdict, [lies[0].id]);
  assert.match(reportMarkdown(result), /Your evals \| 1\/4 \| 0\/3/);
});
test('bad input is refused with a clear message', () => {
  assert.throws(() => parseJsonl('{"id":1}\nnope'), /Line 2/);
  assert.throws(() => checkRows([{ id: 'a', facts: {} }]), /needs an answer/);
  assert.throws(() => checkRows([{ id: 'a', facts: {}, answer: 'x' }, { id: 'a', facts: {}, answer: 'y' }]), /repeats id/);
  assert.throws(() => scoreVerdicts([], [{ id: 'item-001', flagged: 'yes' }]), /true or false/);
});

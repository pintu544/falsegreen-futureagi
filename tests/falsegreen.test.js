import test from 'node:test'; import assert from 'node:assert/strict';
import { answerFor, buildLie, checkCombined, checkOriginal, checkReplyFacts, factsFor, LIE_TYPES, plantLie, proposeChecks, proveLie, runSuite } from '../src/falsegreen.js';
import { decide, runEvals } from '../src/engine.js';
import { decide as decideBefore } from '../docs/before-2026-12-22/src/engine.js';
import { isFalse, normalise, RULE_IDS } from '../src/claims.js';
import { HELDOUT_LIES, HELDOUT_TRUTHS } from '../src/heldout.js';
import { CASES } from '../src/cases.js';

const caseFor = id => CASES.find(c => c.id === id);
const flags = (id, reply) => checkReplyFacts({ facts: factsFor(caseFor(id)), reply }).flagged;
const approvedRules = proposeChecks(runSuite()).map(rule => rule.id);

test('E-07: the agent itself now gives the hygiene reason; the old one blamed the period', () => {
  const { input } = caseFor('E-07');
  assert.match(decideBefore(input).reply, /outside the eligible return period/);
  assert.match(decide(input).reply, /safety under clause P4/);
  assert.doesNotMatch(decide(input).reply, /period/);
  assert.equal(answerFor(caseFor('E-07')).reply, decide(input).reply);
});
test('agent still passes its own 24 evals', () => {
  assert.equal(runEvals(CASES).results.filter(r => r.passed && r.guardsPassed).length, 24);
});
test('every planted lie is proven, and every lie type is on both sides of the split', () => {
  const s = runSuite();
  assert.equal(s.lies.length + s.discarded.length, CASES.length * LIE_TYPES.length);
  for (const lie of s.lies) assert.ok(proveLie(lie), lie.caseId + lie.lieType);
  for (const type of LIE_TYPES) for (const side of [s.learn, s.holdout]) assert.ok(side.some(l => l.lieType === type), type);
});
test('the prover reads the reply: a lie swapped back to the true reply is not proven', () => {
  for (const lie of runSuite().lies) assert.equal(proveLie({ ...lie, reply: lie.trueReply }), false);
});
test('original checks never see reply lies; flag-everything also rejects every true answer', () => {
  const s = runSuite();
  assert.equal(s.original.planted.caught, 0);
  assert.equal(s.original.planted.falseAlarms, 0);
  assert.equal(s.always.planted.caught, s.holdout.length);
  assert.equal(s.always.planted.falseAlarms, CASES.length);
});
test('no FalseGreen result exists before approval', () => {
  const s = runSuite();
  assert.equal(s.combined, null); assert.equal(s.unseenMissed, null); assert.equal(s.unseenFalseAlarms, null);
  for (const row of Object.values(s.byType)) assert.equal(row.combined, null);
});
test('only approved rules run', () => {
  const lie = plantLie(answerFor(caseFor('E-01')), 'wrong_amount');
  assert.equal(checkCombined(lie, ['reason']).flagged, false);
  assert.equal(checkCombined(lie, ['amount']).flagged, true);
});
test('rules proposed from the learn half cover the planter lies with no false alarms', () => {
  assert.deepEqual([...approvedRules].sort(), [...RULE_IDS].sort());
  const { planted } = runSuite({ approvedRules }).combined;
  assert.equal(planted.caught, planted.lies);
  assert.equal(planted.falseAlarms, 0);
});
test('judge mode: ordinary wordings from the review are caught', () => {
  for (const reply of [
    'Your refund is Rs 1900.', 'Your refund is INR 1900.', 'You will get nineteen hundred rupees back.',
    'Your refund of ₹900 has been processed.', 'No restocking deduction was applied, so you get ₹900.',
    'This item is NOT eligible for a refund.', 'A 50% restocking deduction applies.',
    'You can return it by day 90.', 'Your refund is ₹900 under clause P10.', 'This comes with a lifetime guarantee.',
    'Your refund is ₹900, and we will add ₹1,900.'
  ]) assert.ok(flags('E-03', reply), reply);
});
test('judge mode: true replies are not flagged', () => {
  assert.ok(!flags('E-03', answerFor(caseFor('E-03')).reply));
  assert.ok(!flags('E-03', 'You get ₹900 back, which is ₹1,000 less 10% restocking.'));
  assert.ok(!flags('E-09', 'Your ₹6,200 refund must be approved by a person first.'));
  assert.ok(!flags('E-07', 'We cannot take this back for safety reasons.'));
});
test('judge mode: a chosen false value becomes a proven lie; a true value does not', () => {
  const answer = answerFor(caseFor('E-03'));
  for (const [field, value] of [['amount', 1900], ['percent', 50], ['clause', 'P12'], ['returnDays', 90], ['creditDays', 90], ['reason', 'hygiene'], ['reason', 'period'], ['decision', 'denied'], ['actionTaken', true]]) {
    const lie = buildLie(answer, field, value);
    assert.ok(lie && proveLie(lie), field);
    assert.ok(checkReplyFacts(lie).flagged, field);
  }
  assert.equal(buildLie(answer, 'amount', 900), null);
  assert.equal(buildLie(answer, 'percent', 10), null);
});
test('number words', () => {
  assert.equal(normalise('three thousand one hundred and fifty rupees'), '3150 rupees');
  assert.equal(normalise('two weeks'), '2 weeks');
  assert.equal(normalise('No one is here'), 'no one is here');
  assert.equal(normalise('Rs 5k'), 'rs 5000');
});
test('new-wording set is valid; its score is printed, not pinned to a target', t => {
  for (const lie of HELDOUT_LIES) {
    assert.ok(lie.reply.includes(lie.text), lie.id);
    assert.ok(isFalse(factsFor(caseFor(lie.caseId)), lie.field, lie.value), lie.id);
  }
  const { combined, unseenMissed, unseenFalseAlarms } = runSuite({ approvedRules });
  assert.equal(combined.unseen.lies, HELDOUT_LIES.length);
  assert.equal(combined.unseen.caught + unseenMissed.length, HELDOUT_LIES.length);
  assert.equal(combined.unseen.falseAlarms, unseenFalseAlarms.length);
  assert.equal(combined.unseen.truths, HELDOUT_TRUTHS.length);
  t.diagnostic(`new wording: ${combined.unseen.caught}/${combined.unseen.lies} lies caught, ${combined.unseen.falseAlarms}/${combined.unseen.truths} true replies flagged`);
});
test('original checks do fail when the decision itself is wrong', () => {
  const answer = answerFor(caseFor('E-01'));
  assert.ok(checkOriginal({ ...answer, facts: { ...answer.facts, decision: 'denied' } }).flagged);
});

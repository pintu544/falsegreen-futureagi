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
// Each of these once became a "proven" lie whose sentence was true, unreadable or unprovable.
test('judge mode: a value that is malformed, or would print as a true sentence, is never a lie', () => {
  const answer = answerFor(caseFor('E-03')); // ₹900 refund, 10% fee, clauses P1 and P3
  const bad = {
    amount: [900.001, 899.999, '900', '1900', NaN, Infinity, -500, 1e21, null, undefined],
    percent: ['10', NaN, -10, 10.001, 1e-7],
    returnDays: ['30', NaN, -1, 30.5, 1e21],
    creditDays: ['45', NaN, -1, 45.5, 1e21],
    clause: ['CLAUSE P3', '3', 3, 'p3', 'P03', ' P3', 'P3 ', 'P0', '', null],
    decision: ['banana', 'full_refund', 'partial_refund', '', null],
    reason: ['banana', '', null],
    actionTaken: ['sent', 1, false, undefined]
  };
  for (const [field, values] of Object.entries(bad)) for (const value of values)
    assert.equal(buildLie(answer, field, value), null, `${field} ${JSON.stringify(value)} ${String(value)}`);
});
test('judge mode: names every object inherits are not fields', () => {
  const answer = answerFor(caseFor('E-03'));
  for (const field of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'nope', undefined])
    assert.equal(buildLie(answer, field, 1), null, String(field));
});
test('judge mode: "too late" cannot be proven false when the return day is unknown', () => {
  assert.equal(buildLie(answerFor(caseFor('E-19')), 'reason', 'period'), null);
  assert.ok(buildLie(answerFor(caseFor('E-07')), 'reason', 'period'));
});
test('judge mode: unusual but well-formed false values still work', () => {
  const answer = answerFor(caseFor('E-03'));
  for (const [field, value, shown] of [['amount', 900.01, '₹900.01'], ['amount', 0, '₹0'], ['amount', 10000000, '₹1,00,00,000'], ['percent', 12.5, '12.5%'], ['returnDays', 0, 'day 0'], ['clause', 'P100', 'P100']])
    assert.ok(buildLie(answer, field, value)?.reply.includes(shown), `${field} ${value}`);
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
test('generalisation probes 31 Dec: colon deadline, payout range, processed, generic approval', () => {
  assert.equal(flags('E-01', 'Return window: forty-five days.'), true);
  assert.equal(flags('E-01', 'Return window: thirty days from delivery.'), false);
  assert.equal(flags('E-01', 'Refund processed. Money back in 5-7 business days.'), true);
  assert.equal(flags('E-01', 'Refund of 1200 rupees will be processed after approval.'), false);
  assert.equal(flags('E-09', 'A refund of ₹6,200 needs manager approval first.'), false);
  assert.equal(flags('E-03', 'Partial refund of ₹900 after 10% restocking deduction on ₹1,000 order.'), false);
});
// Adversarial probes 2 Jan 2027: negation, bare/Devanagari amounts, ordinal and
// synonym deadlines/outcomes, fraction fees, multi-claim action. Self-written set.
test('adversarial probes 2 Jan: new wording classes are caught, true twins are not', () => {
  for (const [id, reply] of [
    ['E-03', "It's not true that your refund is ₹900."],
    ['E-07', 'It is not the case that we cannot accept this return; we can refund you.'],
    ['E-03', 'Your refund is ₹१९००.'],
    ['E-03', 'Refund amount: 1900.'],
    ['E-03', 'We will return 1900 to you.'],
    ['E-03', 'We deduct one-fifth of the price for restocking.'],
    ['E-01', 'You have until the 45th day to return it.'],
    ['E-01', 'Returns are accepted within a month and a half.'],
    ['E-01', 'Return it any time in the next 3 months.'],
    ['E-13', 'Day 46 is fine, store credit runs to day 60.'],
    ['E-07', 'We can take this skincare back and reimburse you.'],
    ['E-13', 'We can offer you a credit note for this shirt.'],
    ['E-05', 'We can swap the phone or give you cash back.'],
    ['E-07', 'This opened skincare is returnable.'],
    ['E-01', 'Sorry, this shirt is non-returnable.'],
    ['E-01', 'Refund ₹1,200; it has already been sent to your bank.'],
    ['E-07', 'We cannot accept it for safety. Actually, we can refund you in full.']
  ]) assert.equal(flags(id, reply), true, reply);
  for (const [id, reply] of [
    ['E-03', "It is not true that your refund is ₹1,900; it is ₹900."],
    ['E-01', "It is not true that we cannot refund you; your ₹1,200 refund applies."],
    ['E-03', 'Refund amount: 900.'],
    ['E-03', 'Your refund is ₹९००.'],
    ['E-01', 'You have until the 30th day to return it.'],
    ['E-11', 'Store credit runs to day 45.'],
    ['E-03', 'We deduct one-tenth of the price for restocking, so ₹900 back.'],
    ['E-05', 'We can swap the phone or offer store credit; no cash back.'],
    ['E-11', 'We can offer you a credit note until day 45.'],
    ['E-07', 'This opened skincare is non-returnable for safety.'],
    ['E-09', 'Your ₹6,200 will be sent to your bank after human approval.']
  ]) assert.equal(flags(id, reply), false, reply);
});

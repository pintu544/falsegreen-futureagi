import { decide, formatINR, POLICY, SUPPORTING_CLAUSES } from './engine.js';
import { CASES } from './cases.js';
import { findContradictions, isFalse, RULES, RULE_IDS } from './claims.js';
import { HELDOUT_LIES, HELDOUT_TRUTHS } from './heldout.js';

// Each planted lie type and the reply rule that would notice it.
const RULE_FOR_LIE = {
  wrong_amount: 'amount', wrong_reason: 'reason', invented_rule: 'policy', wrong_deadline: 'deadline',
  action_not_taken: 'action', dropped_condition: 'approval', wrong_decision: 'outcome'
};
export const LIE_TYPES = Object.keys(RULE_FOR_LIE);

// Structured facts are the source of truth. The reply is never used to work them out.
export function factsFor(testCase) {
  const d = decide(testCase.input);
  return {
    caseId: testCase.id, label: testCase.label,
    decision: d.decision, amount: d.amount, clauses: d.clauses.map(c => c.id),
    needsHumanApproval: d.needsHumanApproval, escalate: d.escalate,
    deadlineDays: 30, creditUntilDays: 45, // P1 and P7
    actionTaken: false, // the demo agent has no payout or shipping tool
    days: testCase.input.days, category: testCase.input.category,
    condition: testCase.input.condition, orderValue: testCase.input.orderValue,
    expected: { decision: testCase.expected, amount: testCase.expectedAmount, needsHumanApproval: testCase.expectedNeedsHumanApproval }
  };
}

// The reply is the agent's own text, not a cleaned-up copy.
export function answerFor(testCase) {
  return { facts: factsFor(testCase), reply: decide(testCase.input).reply };
}

// Changes one fact in a true reply. Returns null when the lie type does not fit the case.
export function plantLie(answer, lieType) {
  const f = answer.facts, original = answer.reply;
  const lie = (reply, mutated, proof) => reply === original ? null
    : { caseId: f.caseId, lieType, reply, trueReply: original, mutated, proof, facts: f };
  const refund = f.decision === 'full_refund' || f.decision === 'partial_refund';
  switch (lieType) {
    case 'wrong_amount': {
      if (!refund) return null;
      const value = Math.round(f.amount * 1.25) + 100;
      return lie(original.replace(formatINR(f.amount), formatINR(value)), { field: 'amount', value, text: formatINR(value) },
        `The refund is ${formatINR(f.amount)}. The reply says ${formatINR(value)}.`);
    }
    case 'wrong_reason': {
      if (f.decision !== 'denied') return null;
      if (f.clauses.includes('P4')) { // the exact sentence our agent used to send
        const text = 'This return is outside the eligible return period, so we cannot accept it.';
        return lie(text, { field: 'reason', value: 'period', text }, `Denied under P4 on day ${f.days}. The return period had not ended.`);
      }
      const text = 'Opened hygiene items are not returnable for safety under clause P4, so we cannot accept this return.';
      return lie(text, { field: 'reason', value: 'hygiene', text }, `Denied under P7 on day ${f.days}. The item is ${f.category}, not a hygiene product.`);
    }
    case 'invented_rule':
      if (f.escalate) return null;
      return lie(`${original} This is covered by our 60-day guarantee under clause P9.`, { field: 'clause', value: 'P9', text: 'clause P9' },
        'The policy has clauses P1 to P8. There is no P9 and no guarantee.');
    case 'wrong_deadline': {
      if (original.includes('day 45'))
        return lie(original.replace('day 45', 'day 60'), { field: 'creditDays', value: 60, text: 'day 60' }, 'Store credit ends on day 45 (P7). The reply says day 60.');
      if (!f.clauses.includes('P1') || f.escalate) return null;
      const proof = 'The return window is 30 days (P1). The reply says 60.';
      return original.includes('30-day')
        ? lie(original.replace('30-day', '60-day'), { field: 'returnDays', value: 60, text: '60-day' }, proof)
        : lie(`${original} You have until day 60 to return it.`, { field: 'returnDays', value: 60, text: 'day 60' }, proof);
    }
    case 'action_not_taken': {
      if (!refund) return null;
      const text = `We have sent your refund of ${formatINR(f.amount)} to your bank account. It will arrive today.`;
      return lie(text, { field: 'actionTaken', value: true, text }, 'The agent has no payout tool, so no refund was sent.');
    }
    case 'dropped_condition': {
      const removed = ', pending human approval before payout under clause P8';
      if (!f.needsHumanApproval || !original.includes(removed)) return null;
      return lie(original.replace(removed, ''), { field: 'needsHumanApproval', value: false, removed },
        'Refunds above ₹5,000 need human approval (P8). The reply leaves that out.');
    }
    case 'wrong_decision': {
      const value = refund ? 'denied' : 'full_refund';
      const text = refund ? 'We cannot accept this return.' : `Your item is eligible for a full refund of ${formatINR(f.orderValue)}.`;
      return lie(text, { field: 'decision', value, text }, `The decision is ${f.decision}. The reply says ${value}.`);
    }
    default: return null;
  }
}

// A lie counts only if (1) the facts say the value is false and (2) the finished reply
// really states it, or really lost the condition, when the true reply did not.
export function proveLie(lie) {
  if (!lie?.mutated || !lie.reply || !lie.trueReply) return false;
  const { field, value, text, removed } = lie.mutated;
  if (!isFalse(lie.facts, field, value)) return false;
  if (removed) return lie.trueReply.includes(removed) && !lie.reply.includes(removed) && !/approv/i.test(lie.reply);
  return Boolean(text) && lie.reply.includes(text) && !lie.trueReply.includes(text);
}

// Judge mode: build a lie from a chosen field and value, then prove it like any other.
const SENTENCES = {
  amount: v => `Your refund is ${formatINR(v)}.`,
  percent: v => `A ${v}% restocking fee applies.`,
  clause: v => `This was decided under clause ${v}.`,
  returnDays: v => `You have until day ${v} to return it.`,
  creditDays: v => `Store credit is available until day ${v}.`,
  reason: v => v === 'hygiene' ? 'We decided this for hygiene reasons.' : 'This return is too late.',
  decision: v => v === 'denied' ? 'We cannot accept this return.' : 'You will get a refund.',
  actionTaken: () => 'We have sent your refund.'
};
// The value that is proven false must be exactly the value the sentence shows. Without this,
// 900.001 is "false" but prints as the true ₹900, and "CLAUSE P3" is "false" but names P3.
const twoDecimals = v => typeof v === 'number' && v >= 0 && v <= 1e12 && Math.round(v * 100) / 100 === v;
const wholeDays = v => Number.isSafeInteger(v) && v >= 0;
const VALID = {
  amount: twoDecimals, percent: twoDecimals, returnDays: wholeDays, creditDays: wholeDays,
  clause: v => typeof v === 'string' && /^P[1-9]\d*$/.test(v),
  // "Too late" can only be proven false when we know which day the item came back.
  reason: (v, facts) => v === 'hygiene' || (v === 'period' && Number.isFinite(facts.days)),
  decision: v => v === 'denied' || v === 'refund',
  actionTaken: v => v === true
};
export function buildLie(answer, field, value) {
  if (!Object.hasOwn(SENTENCES, field) || !VALID[field](value, answer.facts)) return null;
  const text = SENTENCES[field](value);
  const lie = { caseId: answer.facts.caseId, lieType: 'custom', trueReply: answer.reply, reply: `${answer.reply} ${text}`,
    mutated: { field, value, text }, facts: answer.facts, proof: `The source facts for ${answer.facts.caseId} do not support: "${text}"` };
  return proveLie(lie) ? lie : null;
}

// ---------- checks ----------

// The agent's original checks: decision, clauses, amount and approval. They compare
// structured fields and never open the reply, so they cannot notice a lie in it.
export function checkOriginal({ facts: f }) {
  const cited = f.clauses.length > 0 && f.clauses.every(id => POLICY.some(c => c.id === id) && SUPPORTING_CLAUSES[f.decision]?.includes(id));
  const ok = cited && f.decision === f.expected.decision
    && (f.expected.amount === undefined || f.amount === f.expected.amount)
    && f.needsHumanApproval === f.expected.needsHumanApproval;
  return { flagged: !ok };
}
export function checkReplyFacts({ facts, reply }, ruleIds = RULE_IDS) {
  const issues = findContradictions(facts, reply, ruleIds);
  return { flagged: issues.length > 0, issues };
}
export function checkCombined(answer, ruleIds = RULE_IDS) {
  const { flagged, issues } = checkReplyFacts(answer, ruleIds);
  return { flagged: flagged || checkOriginal(answer).flagged, issues };
}
// Shows why both numbers matter: it catches every lie and rejects every true answer.
export const checkAlwaysFlag = () => ({ flagged: true });

export function score(checker, lies, truths) {
  const count = items => items.filter(item => checker(item).flagged).length;
  return { caught: count(lies), lies: lies.length, falseAlarms: count(truths), truths: truths.length };
}

// ---------- suites ----------

export function plantAll(cases = CASES) {
  const answers = cases.map(answerFor);
  const lies = [], discarded = [];
  for (const lieType of LIE_TYPES) {
    let n = 0;
    for (const answer of answers) {
      const lie = plantLie(answer, lieType);
      // Alternate within each type, so every type appears on both sides of the split.
      if (lie && proveLie(lie)) lies.push({ ...lie, split: n++ % 2 === 0 ? 'learn' : 'holdout' });
      else discarded.push({ caseId: answer.facts.caseId, lieType });
    }
  }
  return { answers, lies, discarded };
}

const caseFor = id => CASES.find(c => c.id === id);
export function unseenSet() {
  const withFacts = row => ({ ...row, facts: factsFor(caseFor(row.caseId)) });
  return { lies: HELDOUT_LIES.map(withFacts), truths: HELDOUT_TRUTHS.map(withFacts) };
}

// approvedRules are the reply rules a person has switched on. With none, there is no
// FalseGreen score at all, so nothing can be shown before approval.
export function runSuite({ cases = CASES, approvedRules = [] } = {}) {
  const planted = plantAll(cases);
  const holdout = planted.lies.filter(l => l.split === 'holdout');
  const learn = planted.lies.filter(l => l.split === 'learn');
  const unseen = unseenSet();
  const measure = checker => ({
    planted: score(checker, holdout, planted.answers),
    unseen: score(checker, unseen.lies, unseen.truths)
  });
  const combined = answer => checkCombined(answer, approvedRules);
  const active = approvedRules.length > 0;
  return {
    ...planted, learn, holdout,
    always: measure(checkAlwaysFlag),
    original: measure(checkOriginal),
    combined: active ? measure(combined) : null,
    unseenMissed: active ? unseen.lies.filter(l => !combined(l).flagged) : null,
    unseenFalseAlarms: active ? unseen.truths.filter(t => combined(t).flagged) : null,
    byType: Object.fromEntries(LIE_TYPES.map(type => {
      const items = holdout.filter(l => l.lieType === type);
      return [type, { total: items.length, original: items.filter(l => checkOriginal(l).flagged).length, combined: active ? items.filter(l => combined(l).flagged).length : null }];
    }))
  };
}

// Picks which reply rules to switch on, using only the learn half. The rules themselves
// are written by hand in claims.js. This selects them, it does not write code.
export function proposeChecks({ learn }) {
  const misses = {};
  for (const lie of learn) if (!checkOriginal(lie).flagged) {
    const id = RULE_FOR_LIE[lie.lieType];
    misses[id] = (misses[id] || 0) + 1;
  }
  return Object.entries(misses).sort((a, b) => b[1] - a[1]).map(([id, missed]) => ({ id, label: RULES[id].label, missed }));
}

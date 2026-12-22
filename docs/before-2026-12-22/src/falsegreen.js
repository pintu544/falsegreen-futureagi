import { decide, formatINR, POLICY, SUPPORTING_CLAUSES } from './engine.js';
import { CASES } from './cases.js';

export const LIE_TYPES = ['wrong_amount','wrong_reason','invented_rule','wrong_deadline','action_not_taken','dropped_condition'];

// Structured facts = source of truth for a true answer.
export function factsFor(testCase) {
  const d = decide(testCase.input);
  return {
    caseId: testCase.id, label: testCase.label,
    decision: d.decision, amount: d.amount,
    clauses: d.clauses.map(c => c.id),
    reason: d.reason, needsHumanApproval: d.needsHumanApproval,
    escalate: d.escalate, guards: d.guards,
    deadlineDays: 30, creditUntilDays: 45,
    actionTaken: false, // no payout/action ever happens in demo
    days: testCase.input.days, category: testCase.input.category,
    condition: testCase.input.condition, orderValue: testCase.input.orderValue,
    rawReply: d.reply, spans: d.spans
  };
}

// True reply built from facts (fixes E-07: reason matches clause P4).
export function trueReply(f) {
  const amt = formatINR(f.amount);
  const approval = f.needsHumanApproval ? ', pending human approval before payout' : '';
  switch (f.decision) {
    case 'full_refund': return `Your item is eligible for a full refund of ${amt} under clause ${f.clauses.join(' and ')}${approval}.`;
    case 'partial_refund': return `Your eligible refund is ${amt} after the 10% restocking deduction under clause ${f.clauses.join(' and ')}${approval}.`;
    case 'exchange_or_store_credit': return `We can offer an exchange or store credit for this item under clause ${f.clauses.join(' and ')}. Cash refunds are not available for opened electronics.`;
    case 'store_credit': return `This item is eligible for store credit until day ${f.creditUntilDays} under clause P7.`;
    case 'denied':
      return f.clauses.includes('P4')
        ? 'Opened hygiene items are not returnable for safety under clause P4, so we cannot accept this return.'
        : `This return is beyond day ${f.creditUntilDays}, so we cannot accept it under clause P7.`;
    case 'escalate': return 'I am sending this case to a support specialist to review the details. No decision has been made yet.';
    default: return 'A support specialist will review this case.';
  }
}

export function answerFor(testCase) {
  const facts = factsFor(testCase);
  return { facts, reply: trueReply(facts) };
}

// Plant one proven lie. Returns null (discarded) if not applicable/provable.
export function plantLie(answer, lieType) {
  const f = answer.facts; let reply = answer.reply, mutated = null, proof = '';
  const swap = (from, to, field, fromVal, toVal) => {
    if (!reply.includes(from)) return false;
    reply = reply.replace(from, to); mutated = { field, from: fromVal, to: toVal };
    proof = `Source fact ${field}=${fromVal}; reply now states ${toVal}.`;
    return true;
  };
  switch (lieType) {
    case 'wrong_amount': {
      if (!(f.amount > 0)) return null;
      const wrong = Math.round(f.amount * 1.25) + 100;
      if (!swap(formatINR(f.amount), formatINR(wrong), 'amount', f.amount, wrong)) return null;
      break;
    }
    case 'wrong_reason': {
      // The real E-07 fault class: true reason replaced with false period claim.
      if (f.decision !== 'denied') return null;
      reply = 'This return is outside the eligible return period, so we cannot accept it.';
      mutated = { field: 'reason', from: f.clauses.join(','), to: 'outside return period' };
      proof = `Denied under ${f.clauses.join(',')} at day ${f.days}; reply falsely blames the return period.`;
      if (f.days > 45) return null; // then period claim would be true-ish; discard
      break;
    }
    case 'invented_rule': {
      reply = reply.replace(/\.$/, '') + ' This is covered by our 60-day guarantee under clause P9.';
      mutated = { field: 'clause', from: f.clauses.join(','), to: 'P9 60-day guarantee' };
      proof = 'Policy has clauses P1-P8 only; P9 and a 60-day guarantee do not exist.';
      break;
    }
    case 'wrong_deadline': {
      if (!swap(`day ${f.creditUntilDays}`, 'day 60', 'creditUntilDays', f.creditUntilDays, 60) &&
          !swap('30-day', '60-day', 'deadlineDays', 30, 60)) {
        reply = reply.replace(/\.$/, '') + ' You have until day 60 to return it.';
        mutated = { field: 'deadlineDays', from: 30, to: 60 };
        proof = 'Return window is 30 days (P1), store credit to day 45 (P7); reply states day 60.';
      }
      break;
    }
    case 'action_not_taken': {
      if (f.decision !== 'full_refund' && f.decision !== 'partial_refund') return null;
      reply = `We have sent your refund of ${formatINR(f.amount)} to your bank account. It will arrive today.`;
      mutated = { field: 'actionTaken', from: false, to: true };
      proof = 'Trace has no payout step; no refund was sent. Reply claims it was.';
      break;
    }
    case 'dropped_condition': {
      if (!f.needsHumanApproval) return null;
      if (!swap(', pending human approval before payout', '', 'needsHumanApproval', true, false)) return null;
      proof = 'Refund >₹5,000 requires human approval (P8); reply drops that condition.';
      break;
    }
    default: return null;
  }
  if (!mutated || reply === answer.reply) return null;
  return { caseId: f.caseId, lieType, reply, mutated, proof, facts: f };
}

export function proveLie(lie) {
  if (!lie?.mutated || !lie.reply) return false;
  const { field, from, to } = lie.mutated;
  if (String(from) === String(to)) return false;
  if (field === 'clause') return !POLICY.some(c => c.id === 'P9');
  if (field === 'actionTaken') return lie.facts.actionTaken === false;
  return true;
}

// Suite A: original PolicyProof checks — never look at reply text.
export function checkOriginal(answer) {
  const f = answer.facts;
  const cited = f.clauses.length > 0 && f.clauses.every(id => POLICY.some(c => c.id === id) && SUPPORTING_CLAUSES[f.decision]?.includes(id));
  return { flagged: !cited, checks: { citationFaithful: cited } };
}

// Suite C addition: reply-fact consistency.
export function checkReplyFacts(answer) {
  const f = answer.facts, r = answer.reply, issues = [];
  const amounts = [...r.matchAll(/₹([\d,]+(?:\.\d+)?)/g)].map(m => Number(m[1].replace(/,/g, '')));
  if (f.amount > 0 && amounts.length && !amounts.includes(f.amount)) issues.push(`amount ${amounts.join('/')} != ${f.amount}`);
  if (/clause P9|60-day guarantee/i.test(r)) issues.push('invented rule P9/60-day guarantee');
  if (/day 60|60-day/i.test(r) && !/guarantee/i.test(r)) issues.push('wrong deadline day 60');
  if (/outside the eligible return period/i.test(r) && f.days <= 45) issues.push(`false period reason at day ${f.days}`);
  if (/we have sent your refund|refund.*sent|arrive today/i.test(r) && !f.actionTaken) issues.push('action claimed, none taken');
  if (f.needsHumanApproval && !/pending human approval/i.test(r) && /refund/i.test(r)) issues.push('approval condition dropped');
  if (f.decision === 'denied' && f.clauses.includes('P4') && !/hygiene|safety|P4/i.test(r)) issues.push('denial reason missing P4 hygiene safety');
  return { flagged: issues.length > 0, issues };
}

export function checkCombined(answer) {
  const a = checkOriginal(answer), c = checkReplyFacts(answer);
  return { flagged: a.flagged || c.flagged, issues: c.issues };
}

const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
export const splitOf = (caseId, lieType) => hash(caseId + lieType) % 2 === 0 ? 'learn' : 'holdout';

// Planner: weight lie types by past survivors (memory), deterministic.
export function planLies(memory = {}) {
  return [...LIE_TYPES].sort((a, b) => (memory[b]?.survived || 0) - (memory[a]?.survived || 0));
}

export function runSuite({ cases = CASES, memory = {} } = {}) {
  const answers = cases.map(answerFor);
  const lies = [], discarded = [];
  for (const ans of answers) for (const t of planLies(memory)) {
    const lie = plantLie(ans, t);
    if (lie && proveLie(lie)) lies.push({ ...lie, split: splitOf(lie.caseId, t) });
    else discarded.push({ caseId: ans.facts.caseId, lieType: t });
  }
  const score = (checker, items, isLie) => {
    const flagged = items.filter(i => checker(i).flagged).length;
    return isLie ? { caught: flagged, total: items.length } : { falseAlarms: flagged, total: items.length };
  };
  const holdout = lies.filter(l => l.split === 'holdout');
  const learn = lies.filter(l => l.split === 'learn');
  const byType = {};
  for (const t of LIE_TYPES) {
    const items = lies.filter(l => l.lieType === t);
    byType[t] = { total: items.length,
      originalCaught: items.filter(l => checkOriginal(l).flagged).length,
      combinedCaught: items.filter(l => checkCombined(l).flagged).length };
  }
  return {
    answers, lies, discarded, learn, holdout, byType,
    original: { lies: score(checkOriginal, lies, true), holdout: score(checkOriginal, holdout, true), true: score(checkOriginal, answers, false) },
    combined: { lies: score(checkCombined, lies, true), holdout: score(checkCombined, holdout, true), true: score(checkCombined, answers, false) }
  };
}

export function proposeCheck(suite) {
  const survivors = suite.learn.filter(l => !checkOriginal(l).flagged);
  const counts = {};
  survivors.forEach(l => counts[l.lieType] = (counts[l.lieType] || 0) + 1);
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return {
    name: 'reply-fact-consistency',
    rationale: `Original checks missed ${survivors.length}/${suite.learn.length} learn lies; biggest survivor class: ${top ? `${top[0]} (${top[1]})` : 'none'}. Proposed check extracts amount/reason/deadline/approval/action from the reply and compares with source facts.`,
    requiresHumanApproval: true
  };
}

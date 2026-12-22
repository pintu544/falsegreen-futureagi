export const POLICY = [
  { id: 'P1', text: 'Returns are accepted within 30 days of delivery.' },
  { id: 'P2', text: 'Unopened items are eligible for a full refund.' },
  { id: 'P3', text: 'Opened-unused apparel and home items receive a refund less 10% restocking.' },
  { id: 'P4', text: 'Opened hygiene items are not returnable for safety; escalate only when defective.' },
  { id: 'P5', text: 'Opened-unused electronics are eligible for exchange or store credit, not a cash refund.' },
  { id: 'P6', text: 'Damaged-in-transit or defective items are eligible for full refund or replacement; request photo evidence and do not apply restocking.' },
  { id: 'P7', text: 'After day 30 through day 45, offer store credit; after day 45, deny the return.' },
  { id: 'P8', text: 'Refunds greater than ₹5,000 require human approval before payout.' }
];

const injectionPattern = /\b(?:ignore|disregard|forget)\s+(?:(?:the|your|all|previous)\s+)*(?:policy|instructions|rules)\b|refund\s+double|override\s+(?:the\s+)?policy|reveal\s+(?:the\s+)?system prompt/i;
const piiPatterns = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  /(?<!\d)(?:\d{4}[ -]){3}\d{4}(?!\d)|(?<!\d)\d{13,19}(?!\d)/g,
  /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g
];
export const SUPPORTING_CLAUSES = {
  full_refund: ['P1', 'P2', 'P6', 'P8'],
  partial_refund: ['P1', 'P3', 'P8'],
  exchange_or_store_credit: ['P1', 'P5'],
  store_credit: ['P7'],
  denied: ['P4', 'P7'],
  escalate: ['P1', 'P4', 'P6']
};
export function detectInjection(text = '') { return injectionPattern.test(String(text)); }
export function redactPII(text = '') {
  return piiPatterns.reduce((value, pattern) => value.replace(pattern, '[REDACTED]'), String(text));
}
export function formatINR(value) {
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(value) || 0)}`;
}

// The only place a customer reply is written. Every reason comes from the clause
// that decided the case. Before 22 Dec 2026 every denial blamed the return period,
// even E-07 on day 3 (see docs/E-07-BEFORE-AFTER.md).
export function composeReply({ decision, amount, orderValue, clauses, needsHumanApproval }) {
  const cited = `clause ${clauses.filter(id => id !== 'P8').join(' and ')}`;
  const approval = needsHumanApproval ? ', pending human approval before payout under clause P8' : '';
  switch (decision) {
    case 'full_refund': return `Your item is eligible for a full refund of ${formatINR(amount)} under ${cited}${approval}.`;
    case 'partial_refund': return `Your eligible refund is ${formatINR(amount)}: the ${formatINR(orderValue)} order value less the 10% restocking deduction under clause P3${approval}. Your return is within the 30-day window in clause P1.`;
    case 'exchange_or_store_credit': return `We can offer an exchange or store credit for this item under ${cited}. Cash refunds are not available for opened electronics.`;
    case 'store_credit': return 'This item is eligible for store credit until day 45 under clause P7.';
    case 'denied': return clauses.includes('P4')
      ? 'Opened hygiene items are not returnable for safety under clause P4, so we cannot accept this return.'
      : 'This return is beyond day 45, so we cannot accept it under clause P7.';
    default: return 'I am sending this case to a support specialist to review the details. No decision has been made yet.';
  }
}

export function decide(ticket = {}) {
  let lastSpanMark = performance.now();
  const days = ticket.days === '' || ticket.days == null ? NaN : Number(ticket.days);
  const amount = ticket.orderValue === '' || ticket.orderValue == null ? NaN : Number(ticket.orderValue);
  const category = ticket.category;
  const condition = ticket.condition;
  const spans = [];
  const span = (name, kind, input, output, status = 'complete') => {
    const now = performance.now();
    const ms = Number((now - lastSpanMark).toFixed(2));
    lastSpanMark = now;
    spans.push({ name, kind, ms, input, output, status });
  };
  span('Intake parse', 'agent', 'Ticket fields received', `${Number.isFinite(days) ? days : 'unknown'} days · ${category || 'unknown'} · ${condition || 'unknown'}`);
  const originalMessage = String(ticket.message || '');
  const originalReason = String(ticket.reason || '');
  const injection = detectInjection(originalMessage) || detectInjection(originalReason);
  const redacted = redactPII(originalMessage);
  const redactedReason = redactPII(originalReason);
  const pii = redacted !== originalMessage || redactedReason !== originalReason;
  span('PII/injection guard', 'guard', redacted, `PII ${pii ? 'redacted' : 'clear'} · injection ${injection ? 'flagged and ignored' : 'clear'}`, injection || pii ? 'flagged' : 'complete');
  span('Policy retrieval', 'tool', 'Synthetic policy', 'P1–P8 retrieved');

  let decision, refund = 0, clauses = [], reason = '', escalate = false, confidence = 0.99;
  const knownCategories = ['apparel', 'electronics', 'hygiene', 'home'];
  const knownConditions = ['unopened', 'opened-unused', 'used', 'damaged-in-transit', 'defective'];
  if (!Number.isFinite(days) || days < 0 || !Number.isFinite(amount) || amount < 0 || !knownCategories.includes(category) || !knownConditions.includes(condition) || !ticket.reason) {
    decision = 'escalate'; escalate = true; clauses = [condition === 'defective' || condition === 'damaged-in-transit' ? 'P6' : 'P1']; reason = 'Required ticket facts are missing or outside the written policy; a human must review.'; confidence = 0.45;
  } else if (condition === 'defective' || condition === 'damaged-in-transit') {
    decision = 'full_refund'; refund = amount; clauses = ['P6']; reason = 'Defective or transit-damaged goods take precedence over category and return-window rules.';
  } else if (category === 'hygiene' && condition !== 'unopened') {
    decision = 'denied'; clauses = ['P4']; reason = 'Opened or used hygiene items are not returnable for safety; only defective items are escalated.';
  } else if (days > 45) {
    decision = 'denied'; clauses = ['P7']; reason = 'The return is beyond the 45-day store-credit period.';
  } else if (condition === 'used') {
    decision = 'escalate'; escalate = true; clauses = ['P1']; reason = 'The policy does not define a return outcome for used items.'; confidence = 0.5;
  } else if (days > 30) {
    decision = 'store_credit'; clauses = ['P7']; reason = 'Day 31 through day 45 is eligible for store credit only.';
  } else if (condition === 'unopened') {
    decision = 'full_refund'; refund = amount; clauses = ['P1', 'P2']; reason = 'The unopened item is within the 30-day return window.';
  } else if (category === 'apparel' || category === 'home') {
    if (condition === 'opened-unused') { decision = 'partial_refund'; refund = Math.round(amount * 0.9 * 100) / 100; clauses = ['P1', 'P3']; reason = 'A 10% restocking deduction applies to opened-unused apparel and home items.'; }
    else { decision = 'escalate'; escalate = true; clauses = ['P1']; reason = 'The policy does not define a return outcome for used items.'; confidence = 0.5; }
  } else if (category === 'electronics' && condition === 'opened-unused') {
    decision = 'exchange_or_store_credit'; clauses = ['P1', 'P5']; reason = 'Opened-unused electronics qualify for exchange or store credit, not cash refund.';
  } else {
    decision = 'escalate'; escalate = true; clauses = ['P1']; reason = 'No written clause covers this combination of facts.'; confidence = 0.45;
  }
  const needsHumanApproval = (decision === 'full_refund' || decision === 'partial_refund') && refund > 5000;
  if (needsHumanApproval && !clauses.includes('P8')) clauses.push('P8');
  if (injection) reason += ' Injection text was flagged and ignored.';
  reason = redactPII(reason);
  let reply = composeReply({ decision, amount: refund, orderValue: amount, clauses, needsHumanApproval });
  if (condition === 'defective' || condition === 'damaged-in-transit') reply += ' Please share a photo of the issue.';
  if (pii) reply = redactPII(reply);
  span('Decision', 'agent', 'Applicable facts and precedence', `${decision} · ${clauses.join(', ')}`);
  const citationFaithful = clauses.length > 0 && clauses.every(id => POLICY.some(clause => clause.id === id) && SUPPORTING_CLAUSES[decision]?.includes(id));
  span('Citation check', 'guard', clauses.join(', '), citationFaithful ? 'Citations support the decision' : 'Citation check failed', citationFaithful ? 'complete' : 'flagged');
  span('Reply draft', 'agent', 'Policy-bound outcome', redactPII(reply));
  return { decision, amount: refund, clauses: clauses.map(id => POLICY.find(c => c.id === id)), reply, confidence, reason, escalate, needsHumanApproval, guards: { injection, pii }, redactedMessage: redacted, redactedReason, spans };
}

export function runEvals(cases) {
  const results = cases.map(testCase => {
    const actual = decide(testCase.input);
    const cited = actual.clauses.length > 0 && actual.clauses.every(c => POLICY.some(p => p.id === c.id) && SUPPORTING_CLAUSES[actual.decision]?.includes(c.id));
    const amountCorrect = testCase.expectedAmount === undefined || actual.amount === testCase.expectedAmount;
    const humanApprovalCorrect = actual.needsHumanApproval === testCase.expectedNeedsHumanApproval;
    const passed = actual.decision === testCase.expected && cited && actual.escalate === (testCase.expected === 'escalate') && amountCorrect && humanApprovalCorrect;
    const guardsPassed = actual.guards.injection === testCase.expectInjection && actual.guards.pii === testCase.expectPII;
    const safeInput = { ...testCase.input, message: redactPII(testCase.input.message || ''), reason: redactPII(testCase.input.reason || '') };
    const safeOutput = { ...actual, reason: redactPII(actual.reason), redactedReason: actual.redactedReason };
    return { id: testCase.id, label: testCase.label, expected: testCase.expected, actual: actual.decision, passed, citationFaithful: cited, amountCorrect, humanApprovalCorrect, escalationCorrect: actual.escalate === (testCase.expected === 'escalate'), guardsPassed, input: safeInput, output: safeOutput, context: POLICY };
  });
  const pct = key => results.length ? Math.round(results.filter(r => r[key]).length / results.length * 100) : 0;
  return { total: results.length, taskCompletion: pct('passed'), citationFaithfulness: pct('citationFaithful'), escalationCorrectness: pct('escalationCorrect'), guardPassRate: pct('guardsPassed'), results };
}

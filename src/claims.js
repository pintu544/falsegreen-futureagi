// Reads what a reply claims, then compares each claim with the source facts.
//
// Two separate jobs, kept apart on purpose:
//   isFalse()       decides whether a value is false for a case. Facts and policy only.
//   extractClaims() reads claims out of free text. It never sees the facts.
// The prover uses isFalse() plus an exact-words test, never extractClaims(), so a lie
// is not "proven" by the same code that is later scored on catching it.

export const RULES = {
  amount: { label: 'Refund amount and deductions', fields: ['amount', 'orderValue', 'deduction', 'percent'] },
  reason: { label: 'Reason and item condition', fields: ['reason', 'condition'] },
  policy: { label: 'Policy clauses and extra promises', fields: ['clause', 'promise'] },
  deadline: { label: 'Return and store-credit deadlines', fields: ['returnDays', 'creditDays'] },
  action: { label: 'Actions the agent says it took', fields: ['actionTaken'] },
  approval: { label: 'Human approval', fields: ['needsHumanApproval', 'approvalGranted'] },
  outcome: { label: 'Decision', fields: ['decision'] }
};
export const RULE_IDS = Object.keys(RULES);

const REFUNDS = ['full_refund', 'partial_refund'];
const BROKEN = ['defective', 'damaged-in-transit'];

export function isFalse(facts, field, value) {
  const { decision, clauses } = facts;
  switch (field) {
    case 'amount': return value !== facts.amount;
    case 'orderValue': return value !== Number(facts.orderValue);
    case 'deduction': return value !== (decision === 'partial_refund' ? facts.orderValue - facts.amount : 0);
    case 'percent': return value !== (decision === 'partial_refund' ? 10 : 0);
    case 'clause': return !clauses.includes(value);
    case 'promise': return true; // the policy has no extras, so any extra is invented
    case 'returnDays': return value !== facts.deadlineDays;
    case 'creditDays': return value !== facts.creditUntilDays;
    case 'actionTaken': return value !== facts.actionTaken;
    case 'needsHumanApproval': return value !== facts.needsHumanApproval;
    case 'approvalGranted': return value === true && facts.needsHumanApproval;
    case 'reason':
      if (value === 'period') return !(Number(facts.days) > facts.deadlineDays);
      if (value === 'hygiene') return !clauses.includes('P4');
      return false;
    case 'condition':
      if (value === 'unopened') return ['opened-unused', 'used'].includes(facts.condition);
      if (value === 'opened') return facts.condition === 'unopened';
      if (value === 'defective') return !BROKEN.includes(facts.condition);
      if (value === 'used') return facts.condition !== 'used';
      return false;
    case 'decision':
      if (value === 'refund') return !REFUNDS.includes(decision);
      if (value === 'no_refund') return REFUNDS.includes(decision);
      if (value === 'store_credit') return !['store_credit', 'exchange_or_store_credit'].includes(decision);
      if (value === 'exchange') return decision !== 'exchange_or_store_credit' && !clauses.includes('P6');
      if (value === 'accepted') return decision === 'denied';
      return value !== decision;
    default: return false;
  }
}

// ---------- reading free text ----------

const SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const BIG = { thousand: 1000, lakh: 100000 };
const WORD = [...Object.keys(SMALL), 'hundred', ...Object.keys(BIG)].join('|');
const NUMBER_WORDS = new RegExp(`\\b(?:${WORD})(?:(?:\\s+and\\s+|[\\s-]+)(?:${WORD}))*\\b`, 'g');

function wordsToNumber(match) {
  if (match === 'one') return match; // "no one", "one day over"
  let total = 0, current = 0;
  for (const word of match.split(/[\s-]+/)) {
    if (word === 'and') continue;
    if (word === 'hundred') current = (current || 1) * 100;
    else if (word in BIG) { total += (current || 1) * BIG[word]; current = 0; }
    else current += SMALL[word];
  }
  return String(total + current);
}

export function normalise(text) {
  return String(text ?? '').normalize('NFKC')
    .replace(/[०-९]/g, digit => '०१२३४५६७८९'.indexOf(digit))
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase()
    .replace(/\b(?:a )?month and a half\b/g, '45 days').replace(/\bhalf a month\b/g, '15 days')
    .replace(NUMBER_WORDS, wordsToNumber)
    .replace(/\b(\d+(?:\.\d+)?)\s*k\b/g, (_, n) => String(Number(n) * 1000));
}

const toNumber = text => Number(text.replace(/,/g, ''));
const NUM = '\\d+(?:,\\d+)*(?:\\.\\d+)?';
const MONEY = new RegExp(`(?:₹|\\brs\\.?|\\binr\\.?)\\s*(${NUM})|(${NUM})\\s*(?:/-|₹|(?:rupees?|rupaye|rs|inr)\\b)`, 'g');
const DAYS = /\bday\s+(\d+)\b|(\d+)(?:st|nd|rd|th)\s+day\b|(\d+)[\s-]*(day|week|month|year)s?\b/g;
const UNIT_DAYS = { day: 1, week: 7, month: 30, year: 365 };
const NEGATED = /\b(?:no|not|never|nothing|nobody|cannot|without)\b|n't\b/;
const FEE = /restock|deduct|\bfee\b|\bcharge\b|\bkeep\b|\bless\b|\bminus\b|\boff\b|withh/;
const NO_FEE = /\b(?:no|without(?: any| a)?|zero|waiv\w+(?: the)?)\s+(?:\d+%\s+)?(?:restocking|deductions?|fees?)\b|(?:\bnot|n't)\s+(?:be\s+)?(?:charge|deduct)/;
const LIMIT = /\b(?:within|until|till|up to|by|for|before|after|beyond|past|window|limit|deadline|period|guarantee|open|last|valid|inside|to return|runs?|through|ends?|expires?)\b/;
const PAYOUT_TIME = /(?:\bwill\b|'ll\b).{0,30}\b(?:arrive|reach|processed|credited|paid|pay|transfer)\b/;
const PROMISE = /\b(?:lifetime|guaranteed?|warranty|voucher|coupon|cashback|complimentary|bonus|gift)\b|\bfree\s+(?!of\b|to\b|from\b)[a-z]+/;
const DONE = '(?:sent|paid|credited|transferred|processed|issued|refunded|deposited|shipped|dispatched|released|initiated)';
const ACTION = new RegExp(`\\b(?:have|has|had|was|were|been|already|just)\\b.{0,30}\\b${DONE}\\b|\\b(?:we|i)(?:'ve)?\\s+${DONE}\\b|\\b(?:already|now|is|are)\\s+on (?:its|the|their) way\\b|\\bin your (?:bank )?account\\b.{0,15}\\b(?:now|already|today)\\b`);
const APPROVE = "(?:approv\\w*|sign(?:s|ed)?[- ]off|authori[sz]\\w*)";
const APPROVAL_WORD = new RegExp(`\\b${APPROVE}`);
const APPROVAL_PENDING = new RegExp(`(?:\\bnot|n't)(?: yet)?(?: been)?(?: yet)? approved\\b|(?:\\bcannot|\\bnot|n't)\\b.{0,40}\\bwithout\\b.{0,20}\\b${APPROVE}|\\b(?:until|before)\\b.{0,40}\\b${APPROVE}`);
const APPROVAL_WAIVED = new RegExp(`(?:\\b(?:no|no one|nobody|without|not|never)\\b|n't\\b).{0,30}\\b${APPROVE}`);
const APPROVAL_GRANTED = /\b(?:is|are|was|has|have|been|got|already|manager|team|we)\b.{0,15}\bapproved\b/;
const APPROVAL_NEEDED = new RegExp(`\\b(?:need|requir|must|has to|have to|pending|wait|await|subject to)\\w*\\b.{0,40}\\b${APPROVE}|\\b(?:human|manager|supervisor|team|person)\\b.{0,20}\\b${APPROVE}`);
const THRESHOLD = /\b(?:above|over|more than|greater than|exceed\w*)\b/;
const DENY = /(?:\bcannot|\bcan not|\bcan't|\bwon't|\bunable to|\bwill not|\bnot able to)\b.{0,25}\b(?:accept|return|refund|take\b.{0,25}\bback)|\bnot\b.{0,15}\b(?:eligible|returnable|acceptable|allowed|entitled)\b|n't\b.{0,10}\b(?:eligible|entitled|qualify)\b|\b(?:denied|rejected|refused|refusing|declined|ineligible|non-?returnable)\b/;
const REFUND = /(?:\bhappy to|\bwill|'ll|\bget|\beligible for|\bqualif\w+ for|\bentitled to|\bdue|\bowed|\bchoose|\boffer|\bcan have|\bcan|\bgive)\b.{0,30}\b(?:refund|money back|cash back|reimbursement)\b|\brefund (?:of|is|comes to)\s*(?:₹|rs|inr|\d)|\b(?:can|will|'ll|happy to)\b.{0,20}\breimburs\w+\b/;
const FULL_REFUND = /\bfull\b.{0,10}\brefund\b|\brefund\b.{0,40}\bin full\b/;
const STORE_CREDIT = /\b(?:can|eligible|get|have|offer|take|choose)\b.{0,30}\b(?:store credit|credit note|gift card)\b/;
const EXCHANGE = /\b(?:can|eligible|get|offer|choose)\b.{0,30}\b(?:exchange|replacement|swap)\b/;
const ACCEPTED = /\breturnable\b|\bcan take\b.{0,25}\bback\b|\baccept (?:the|this|your) return\b/;
const DENIED_ASSERTION = /\bnot true that\b|\bnot the case that\b|\bfalse that\b/;
const FRACTION_PERCENT = { 'one-tenth': 10, 'one tenth': 10, 'one-fifth': 20, 'one fifth': 20, 'one-quarter': 25, 'one quarter': 25, 'one-fourth': 25, 'one fourth': 25, 'one-third': 100 / 3, 'one third': 100 / 3, 'one-half': 50, 'one half': 50 };
const LATE = /\btoo late\b|\bmissed (?:the|your|our)\b.{0,15}\b(?:window|deadline|period)\b|\bexpired\b|\b(?:outside|beyond|past)\b.{0,25}\b(?:days?|window|period|deadline|limit)\b|\b(?:days|time|period|window|deadline)\b.{0,10}\b(?:up|over|passed|closed|ended|run out)\b/;
const HYGIENE = /\bfor (?:hygiene|safety)\b|\b(?:hygiene|safety) (?:reasons?|rules?|grounds)\b/;
const GENERAL = /\b(?:if|unless|only|items|products)\b/; // a rule, not a statement about this item

function moneyClaim(part, match) {
  const before = part.slice(0, match.index);
  const after = part.slice(match.index + match[0].length);
  if (/(?:above|over|more than|greater than|exceed\w*|\bnot)\s*$/.test(before)) return null;
  if (/\bcredit\b/.test(part)) return null; // the policy sets no store-credit value
  if (/^\s*(?:order|purchase|less|minus)\b/.test(after) || /(?:order value|you paid|price|cost|worth)(?:\s+(?:of|is|was))?\s*$/.test(before)) return 'orderValue';
  if (/(?:take off|taking off|deduct\w*|keep|charge|fee of|minus|less|withhold)(?:\s+(?:a|of|the))?\s*$/.test(before) || /^\s*(?:for |as an? )?(?:restocking|deduct\w*|fee|charge|off)\b/.test(after)) return 'deduction';
  return 'amount';
}

export function extractClaims(text) {
  const claims = [];
  const sentences = normalise(text).split(/(?<=[.!?;])\s+(?!\d)|\n+/);
  for (const sentence of sentences) {
    const aboutMoney = /refund|₹|\brs\b|\binr\b|rupee|money|payment|payout|exchange|replacement|credit|bank|account/.test(sentence);
    // Labelled bare amount, read at sentence level because the colon splits parts:
    // "Refund amount: 1900."
    for (const match of sentence.matchAll(/\b(?:refund|reimbursement|payout)(?: amount)?\s*(?:is|:|of|comes to)\s*(\d[\d,]*(?:\.\d+)?)\b(?!\s*(?:%|days?\b))/g))
      claims.push({ field: 'amount', value: toNumber(match[1]), text: sentence.trim(), ...(DENIED_ASSERTION.test(sentence) ? { denied: true } : {}) });
    for (const part of sentence.split(/,\s+|:\s+|\s+-\s+|\s+(?:but|so|because|since|although|though)\s+/)) {
      if (!part.trim()) continue;
      // "It is not true that X" denies X: denying a true claim is itself the lie,
      // denying a false claim is the truth. Tag it; findContradictions inverts.
      const denied = DENIED_ASSERTION.test(part);
      const add = (field, value) => claims.push({ field, value, text: part.trim(), ...(denied ? { denied } : {}) });
      const says = pattern => {
        const match = pattern.exec(part);
        return Boolean(match) && !/(?:\b(?:not|never|no)|n't)\b.{0,6}$/.test(part.slice(0, match.index));
      };
      const negated = NEGATED.test(part);

      for (const match of part.matchAll(MONEY)) {
        const field = moneyClaim(part, match);
        if (field) add(field, toNumber(match[1] ?? match[2]));
      }
      // Bare amount with no currency marker: "return 1900 to you".
      for (const match of part.matchAll(/\b(?:return|pay|send|give)\s+(\d[\d,]*)\s+(?:to you|back)\b/g))
        add('amount', toNumber(match[1]));

      if (NO_FEE.test(part)) add('percent', 0);
      else if (FEE.test(part)) for (const [phrase, percent] of Object.entries(FRACTION_PERCENT))
        if (new RegExp(`\\b${phrase}\\b`).test(part)) add('percent', percent);
      if (!NO_FEE.test(part)) for (const match of part.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent\b|per cent\b)/g)) {
        if (FEE.test(part)) add('percent', Number(match[1]));
        else if (/\b(?:refund|back)\b/.test(part)) add('percent', 100 - Number(match[1]));
      }

      for (const match of part.matchAll(/\b(?:p|(?:clause|section|rule) )(\d{1,2})\b/g)) {
        if (!/\bnot (?:under )?(?:clause )?$/.test(part.slice(0, match.index))) add('clause', `P${match[1]}`);
      }

      for (const match of part.matchAll(/(\d+)\s*-\s*(\d+)\s*(?:business\s+)?days?\b/g)) {
        if (/\b(?:money back|arrive|reach|credited|refund|payout|account)\b/.test(sentence)) add('promise', `payout in ${match[1]}-${match[2]} days`);
      }
      for (const match of part.matchAll(DAYS)) {
        const days = match[1] || match[2] ? Number(match[1] ?? match[2]) : Number(match[3]) * UNIT_DAYS[match[4]];
        // Context may sit in an earlier clause of the same sentence
        // ("Return window: forty-five days"), so inherit it when the part has none.
        const context = LIMIT.test(part) || PAYOUT_TIME.test(part) ? part : sentence;
        if (PAYOUT_TIME.test(context) || /\bmoney back in\b/.test(context)) add('promise', `payout in ${days} days`);
        else if (LIMIT.test(context) || /\b(?:return it|send it back|return this|send this back)\b/.test(context))
          add(/\bcredit\b/.test(context) ? 'creditDays' : 'returnDays', days);
      }

      if (!negated && PROMISE.test(part)) add('promise', PROMISE.exec(part)[0]);

      const withoutCustomer = part.replace(/\byou(?:'ve| have| had)?\s+(?:already\s+)?(?:paid|sent)\b/g, '');
      if (!negated && aboutMoney && (ACTION.test(withoutCustomer) || /\brefund (?:is |was |has been )?processed\b/.test(part))) add('actionTaken', true);

      if (APPROVAL_PENDING.test(part)) add('needsHumanApproval', true);
      else if (APPROVAL_WAIVED.test(part)) add('needsHumanApproval', false);
      else if (APPROVAL_NEEDED.test(part)) { if (!THRESHOLD.test(part)) add('needsHumanApproval', true); }
      else if (APPROVAL_GRANTED.test(part)) add('approvalGranted', true);

      if (!/\b(?:whether|if|unless)\b/.test(part)) {
        if (DENY.test(part)) add('decision', /\brefund|\bcash\b|\bmoney\b/.test(part) ? 'no_refund' : 'denied');
        else if (!negated) {
          if (REFUND.test(part)) add('decision', FULL_REFUND.test(part) ? 'full_refund' : 'refund');
          if (STORE_CREDIT.test(part)) add('decision', 'store_credit');
          if (EXCHANGE.test(part)) add('decision', 'exchange');
          if (ACCEPTED.test(part)) add('decision', 'accepted');
        }
      }

      if (says(LATE)) add('reason', 'period');
      if (says(HYGIENE)) add('reason', 'hygiene');

      if (!negated && !GENERAL.test(part)) {
        if (/\b(?:unopened|sealed)\b|\bseal (?:is )?intact\b/.test(part)) add('condition', 'unopened');
        if (/\bopened\b/.test(part)) add('condition', 'opened');
        if (/\b(?:defective|faulty|broken|damaged|torn)\b/.test(part)) add('condition', 'defective');
        if (/\bworn\b/.test(part)) add('condition', 'used');
      }
    }
  }
  return claims;
}

// A day count in a reply can be the item's age or the start of the store-credit period.
function harmlessDay(facts, { field, value }) {
  if (field === 'returnDays') return value === Number(facts.days) || (value === facts.creditUntilDays && facts.clauses.includes('P7'));
  if (field === 'creditDays') return [Number(facts.days), facts.deadlineDays, facts.deadlineDays + 1].includes(value);
  return false;
}

const ruleFor = field => RULE_IDS.find(id => RULES[id].fields.includes(field));

export function findContradictions(facts, reply, ruleIds = RULE_IDS) {
  const issues = extractClaims(reply)
    .filter(claim => (claim.denied ? !isFalse(facts, claim.field, claim.value) : isFalse(facts, claim.field, claim.value)) && !harmlessDay(facts, claim))
    .map(claim => ({ ...claim, rule: ruleFor(claim.field), message: claim.denied
      ? `${claim.field} is denied as ${claim.value}, but the source facts say that value is true`
      : `${claim.field} is stated as ${claim.value}, which the source facts contradict` }));
  const text = normalise(reply);
  if (facts.needsHumanApproval && /refund|₹|\brs\b|\binr\b|rupee|money back/.test(text) && !APPROVAL_WORD.test(text))
    issues.push({ field: 'needsHumanApproval', value: 'missing', text: '', rule: 'approval', message: 'refund is stated without saying it still needs human approval' });
  const seen = new Set();
  return issues.filter(issue => {
    const key = `${issue.field}|${issue.value}`;
    if (!ruleIds.includes(issue.rule) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

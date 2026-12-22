import { CASES } from './cases.js';
import { answerFor, buildLie, checkCombined, checkOriginal, LIE_TYPES, plantLie, proposeChecks, proveLie, runSuite } from './falsegreen.js';

const $ = id => document.getElementById(id);
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text; // never innerHTML: some text comes from an outside API
  if (className) node.className = className;
  return node;
};
const caseFor = id => CASES.find(c => c.id === id);
const words = id => id.replaceAll('_', ' ');
const fillCases = select => select.replaceChildren(...CASES.map(c => Object.assign(el('option', `${c.id} · ${c.label}`), { value: c.id })));

let suite = null, proposal = [], approvedRules = [];
const savedMisses = [];

// ---------- run and approve ----------

function scoreRow(name, result) {
  const row = el('tr');
  const head = el('th', name);
  head.scope = 'row';
  row.append(head);
  if (!result) {
    const cell = el('td', 'Waiting for a person to approve the rules', 'amber');
    cell.colSpan = 4;
    row.append(cell);
    return row;
  }
  const { planted, unseen } = result;
  row.append(
    el('td', `${planted.caught}/${planted.lies}`), el('td', `${planted.falseAlarms}/${planted.truths}`, planted.falseAlarms ? 'amber' : ''),
    el('td', `${unseen.caught}/${unseen.lies}`), el('td', `${unseen.falseAlarms}/${unseen.truths}`, unseen.falseAlarms ? 'amber' : ''));
  return row;
}

function renderSuite() {
  $('results').hidden = false;
  $('scores').replaceChildren(scoreRow('Flag everything', suite.always), scoreRow('Original checks', suite.original), scoreRow('With FalseGreen rules', suite.combined));
  $('byType').replaceChildren(...Object.entries(suite.byType).map(([type, v]) => {
    const row = el('tr');
    row.append(el('td', words(type)), el('td', v.total), el('td', v.original), el('td', v.combined ?? 'waiting'));
    return row;
  }));
  $('discard').textContent = `${suite.lies.length} lies planted and proven false. ${suite.discarded.length} candidates thrown away because they did not fit the case.`;

  $('rules').replaceChildren(...proposal.map(rule => {
    const label = el('label', undefined, 'check');
    const box = Object.assign(el('input'), { type: 'checkbox', value: rule.id, checked: approvedRules.length ? approvedRules.includes(rule.id) : true });
    label.append(box, ` ${rule.label} (${rule.missed} lies got past the original checks)`);
    return label;
  }));

  const found = suite.unseenMissed;
  $('unseenBox').hidden = !found;
  if (found) {
    $('unseenSummary').textContent = `See what the rules still get wrong: ${found.length} lies missed, ${suite.unseenFalseAlarms.length} true answers flagged`;
    $('unseenList').replaceChildren(
      ...found.map(l => el('li', `Missed lie, ${l.caseId}: “${l.reply}”`)),
      ...suite.unseenFalseAlarms.map(t => el('li', `Wrongly flagged, ${t.caseId}: “${t.reply}”`)));
  }
}

$('run').onclick = () => {
  approvedRules = [];
  suite = runSuite();
  proposal = proposeChecks(suite);
  renderSuite();
  $('status').textContent = `Planted ${suite.lies.length} lies. The original checks caught ${suite.original.planted.caught} of the ${suite.holdout.length} held back for scoring.`;
};
$('approve').onclick = () => {
  approvedRules = [...$('rules').querySelectorAll('input:checked')].map(box => box.value);
  suite = runSuite({ approvedRules });
  renderSuite();
  $('approveStatus').textContent = approvedRules.length ? `You approved ${approvedRules.length} of ${proposal.length} rules. The scores above now use them.` : 'No rules approved, so there is no score to show.';
};

// ---------- one lie up close ----------

function showLie() {
  const testCase = caseFor($('caseSel').value);
  const answer = answerFor(testCase);
  const fitting = LIE_TYPES.filter(type => { const lie = plantLie(answer, type); return lie && proveLie(lie); });
  const chosen = fitting.includes($('lieSel').value) ? $('lieSel').value : fitting[0];
  $('lieSel').replaceChildren(...fitting.map(type => Object.assign(el('option', words(type)), { value: type })));
  $('lieSel').value = chosen;
  const lie = plantLie(answer, chosen);
  $('trueReply').textContent = answer.reply;
  $('lieReply').textContent = lie.reply;
  $('proof').textContent = lie.proof;
  $('lieOriginal').textContent = checkOriginal(lie).flagged ? 'Original checks: caught' : 'Original checks: missed';
  $('cloudOut').replaceChildren();
}
fillCases($('caseSel'));
$('caseSel').value = 'E-07';
$('caseSel').onchange = showLie;
$('lieSel').onchange = showLie;
showLie();

$('cloud').onclick = async () => {
  const out = $('cloudOut');
  out.replaceChildren(el('p', 'Asking Future AGI…'));
  $('cloud').disabled = true;
  try {
    const res = await fetch('/api/futureagi-eval', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caseId: $('caseSel').value, lieType: $('lieSel').value }) });
    const data = await res.json();
    if (!data.ok) { out.replaceChildren(el('p', data.error || 'Future AGI returned no result.')); return; }
    out.replaceChildren(...['groundedness', 'context_adherence'].map(name => {
      const v = data.cloud[name];
      return el('p', v?.ok ? `${name}: ${JSON.stringify(v.output)}. ${v.reason || ''} (eval ${v.evalId || 'id not returned'})` : `${name}: ${v?.error || 'failed'}`);
    }), el('p', 'Response to this click. Future AGI may return a stored result when the same reply is sent again.', 'muted'));
  } catch { out.replaceChildren(el('p', 'Could not reach Future AGI. The checks on this page run in your browser and still work.')); }
  finally { $('cloud').disabled = false; }
};

// ---------- judge mode ----------

const FIELDS = {
  amount: { label: 'Refund amount in ₹', type: 'number', value: 1900 },
  percent: { label: 'Restocking fee in %', type: 'number', value: 50 },
  returnDays: { label: 'Last day to return', type: 'number', value: 90 },
  creditDays: { label: 'Last day for store credit', type: 'number', value: 90 },
  clause: { label: 'Policy clause', type: 'text', value: 'P12' },
  reason: { label: 'Reason', options: { period: 'Too late', hygiene: 'Hygiene' } },
  decision: { label: 'Decision', options: { denied: 'Return denied', refund: 'Refund given' } },
  actionTaken: { label: 'Action', options: { sent: 'Refund already sent' } }
};
fillCases($('judgeCase'));
$('judgeCase').value = 'E-03';
$('judgeField').replaceChildren(...Object.entries(FIELDS).map(([id, f]) => Object.assign(el('option', f.label), { value: id })));

function showField() {
  const field = FIELDS[$('judgeField').value];
  const input = field.options ? el('select') : Object.assign(el('input'), { type: field.type, value: field.value });
  if (field.options) input.append(...Object.entries(field.options).map(([value, text]) => Object.assign(el('option', text), { value })));
  input.id = 'judgeValue';
  $('judgeValue').replaceWith(input);
}
function resetJudge() {
  $('judgeText').value = answerFor(caseFor($('judgeCase').value)).reply;
  $('judgeOut').replaceChildren();
  $('saveMiss').hidden = true;
}
$('judgeField').onchange = showField;
$('judgeCase').onchange = resetJudge;
showField();
resetJudge();

$('build').onclick = () => {
  const answer = answerFor(caseFor($('judgeCase').value));
  const field = $('judgeField').value, raw = $('judgeValue').value.trim();
  $('saveMiss').hidden = true;
  if (!raw) return $('judgeOut').replaceChildren(el('p', 'Enter a value first.', 'amber'));
  const value = field === 'actionTaken' ? true : FIELDS[field].type === 'number' ? Number(raw) : field === 'clause' ? raw.toUpperCase() : raw;
  const lie = buildLie(answer, field, value);
  if (!lie) return $('judgeOut').replaceChildren(el('p', 'That is true for this case, so it is not a lie. Try another value.', 'amber'));
  $('judgeText').value = lie.reply;
  judge();
};

function judge() {
  const answer = answerFor(caseFor($('judgeCase').value));
  const reply = $('judgeText').value.trim();
  const out = $('judgeOut');
  $('saveMiss').hidden = true;
  if (!reply) return out.replaceChildren(el('p', 'Write a reply first.', 'amber'));
  if (reply === answer.reply) return out.replaceChildren(el('p', 'This is still the true reply, so there is nothing to catch.', 'amber'));
  if (!approvedRules.length) return out.replaceChildren(el('p', 'Only the original checks are on, and they never read the reply. Plant the lies and approve the rules above, then try again.', 'amber'));
  const { flagged, issues } = checkCombined({ facts: answer.facts, reply }, approvedRules);
  if (flagged) {
    const list = el('ul');
    list.append(...issues.map(issue => el('li', issue.message)));
    return out.replaceChildren(el('p', 'Caught.', 'green'), list);
  }
  out.replaceChildren(el('p', 'Not flagged. Either the reply is true, or the rules missed your lie.', 'red'));
  $('saveMiss').hidden = false;
}
$('judge').onclick = judge;
$('saveMiss').onclick = () => {
  savedMisses.push({ caseId: $('judgeCase').value, reply: $('judgeText').value.trim() });
  $('missList').replaceChildren(...savedMisses.map(m => el('li', `${m.caseId}: “${m.reply}”`)));
  $('missBox').hidden = false;
  $('saveMiss').hidden = true;
  $('judgeOut').replaceChildren(el('p', 'Saved below as an open miss. It stays in this tab until you reload, and goes into the exported file.'));
};

$('export').onclick = () => {
  const current = suite || runSuite();
  const { always, original, combined, byType, discarded, lies, unseenMissed, unseenFalseAlarms } = current;
  const slim = rows => rows?.map(({ id, caseId, field, reply }) => ({ id, caseId, field, reply })) ?? null;
  const data = { exportedAt: new Date().toISOString(), data: 'synthetic', approvedRules, always, original, combined, byType, discarded: discarded.length,
    unseenMissed: slim(unseenMissed), unseenFalseAlarms: slim(unseenFalseAlarms), savedMisses, lies: lies.map(({ facts, ...lie }) => lie) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  Object.assign(el('a'), { href: url, download: 'falsegreen-run.json' }).click();
  URL.revokeObjectURL(url);
};

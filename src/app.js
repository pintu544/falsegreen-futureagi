import { CASES } from './cases.js';
import { formatINR } from './engine.js';
import { answerFor, buildLie, checkCombined, checkOriginal, LIE_TYPES, plantLie, proposeChecks, proveLie, runSuite, unseenSet } from './falsegreen.js';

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

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const goTo = node => {
  node.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
  node.focus({ preventScroll: true });
};
// Shows a reply with the part that matters highlighted.
const showReply = (node, reply, part) => {
  const at = part ? reply.indexOf(part) : -1;
  if (at < 0) return node.replaceChildren(reply);
  node.replaceChildren(reply.slice(0, at), el('mark', part), reply.slice(at + part.length));
};

let suite = null, proposal = [], approvedRules = [], rulesDecided = false;
let judged = false; // true while a verdict is on screen in judge mode
const savedMisses = [];

// ---------- the wall: one cell per lie ----------

const unseenLies = unseenSet().lies;
function renderWall(wallId, countId, lies, name) {
  const wall = $(wallId);
  // Keep the same cells between runs, so an approval turns them green in place.
  if (wall.children.length !== lies.length) wall.replaceChildren(...lies.map((_, i) => {
    const cell = el('span', undefined, 'cell');
    cell.style.setProperty('--i', i);
    return cell;
  }));
  const caught = lies.map(lie => (approvedRules.length ? checkCombined(lie, approvedRules) : checkOriginal(lie)).flagged);
  caught.forEach((yes, i) => wall.children[i].classList.toggle('caught', yes));
  const total = caught.filter(Boolean).length;
  $(countId).textContent = `${total}/${lies.length}`;
  wall.setAttribute('aria-label', `${name}: ${total} of ${lies.length} caught, ${lies.length - total} got past the checks`);
}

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

// Same numbers as the table, stacked for a phone: one card per check.
function scoreCard(name, result) {
  const card = el('article', undefined, 'score-card');
  card.append(el('h3', name));
  if (!result) { card.append(el('p', 'Waiting for a person to approve the rules', 'amber')); return card; }
  const dl = el('dl', undefined, 'score-card-grid');
  const pair = (label, value, warn) => {
    const box = el('div');
    box.append(el('dt', label), el('dd', value, warn ? 'amber' : ''));
    return box;
  };
  dl.append(
    pair('Planter lies caught', `${result.planted.caught}/${result.planted.lies}`),
    pair('True replies flagged', `${result.planted.falseAlarms}/${result.planted.truths}`, result.planted.falseAlarms),
    pair('New-wording lies caught', `${result.unseen.caught}/${result.unseen.lies}`),
    pair('Reworded truths flagged', `${result.unseen.falseAlarms}/${result.unseen.truths}`, result.unseen.falseAlarms));
  card.append(dl);
  return card;
}

// Confusion-style 2x2 for the harder set, using whichever check the wall is showing.
function renderConfusion(now) {
  const { caught, lies, falseAlarms, truths } = now.unseen;
  $('confusionTitle').textContent = approvedRules.length ? 'With FalseGreen rules' : 'Original checks only';
  const cell = (label, value, kind) => {
    const box = el('div', undefined, `confusion-cell ${kind}`);
    box.append(el('strong', String(value)), el('span', label));
    return box;
  };
  $('confusionGrid').replaceChildren(
    el('span', '', 'confusion-corner'), el('span', 'Flagged', 'confusion-head'), el('span', 'Not flagged', 'confusion-head'),
    el('span', 'Lie', 'confusion-head'), cell('lies caught', caught, 'good'), cell('lies missed', lies - caught, lies - caught ? 'bad' : 'good'),
    el('span', 'True reply', 'confusion-head'), cell('true replies flagged', falseAlarms, falseAlarms ? 'bad' : 'good'), cell('true replies passed', truths - falseAlarms, 'good'));
  $('confusionNote').textContent = approvedRules.length
    ? 'Approve different rules above and this box, the wall and the table all move together.'
    : 'The original checks never read the reply, so every lie lands in “missed”. Approve the rules above to see the box change.';
}

// A snippet an eval engineer can paste into an issue: both numbers plus the caveats,
// never the caught count on its own.
function snippetData() {
  const row = (name, r) => r
    ? { check: name, planterCaught: `${r.planted.caught}/${r.planted.lies}`, planterTrueFlagged: `${r.planted.falseAlarms}/${r.planted.truths}`,
        newWordingCaught: `${r.unseen.caught}/${r.unseen.lies}`, newWordingTrueFlagged: `${r.unseen.falseAlarms}/${r.unseen.truths}` }
    : { check: name, status: 'waiting for a person to approve the rules' };
  return {
    tool: 'FalseGreen', url: 'https://falsegreeen.xyz/', data: 'synthetic',
    approvedRules,
    results: [row('Flag everything', suite.always), row('Original checks', suite.original), row('With FalseGreen rules', suite.combined)],
    caveats: ['Planter lies use the sentence patterns the rules were built for.',
      'New-wording lies were written by hand by the same author as the rules: harder, not independent.',
      'No outside team has used it yet.']
  };
}
function markdownSnippet() {
  const d = snippetData();
  const lines = d.results.map(r => r.status
    ? `| ${r.check} | ${r.status} | | | |`
    : `| ${r.check} | ${r.planterCaught} | ${r.planterTrueFlagged} | ${r.newWordingCaught} | ${r.newWordingTrueFlagged} |`);
  return ['**FalseGreen run** (synthetic data) — lies caught (recall) and true replies flagged (false positives):', '',
    '| Check | Planter lies caught | True flagged | New-wording lies caught | True flagged |',
    '|---|---|---|---|---|', ...lines, '',
    ...d.caveats.map(c => `- ${c}`), `- ${d.url}`].join('\n');
}

function showTypeExample(type) {
  const lie = suite.holdout.find(l => l.lieType === type);
  if (!lie) return;
  $('typeExample').hidden = false;
  $('typeExampleTitle').textContent = `Example: ${words(type)} (${lie.caseId})`;
  showReply($('typeTrue'), lie.trueReply, lie.mutated.removed);
  showReply($('typeLie'), lie.reply, lie.mutated.text);
  $('typeProof').textContent = lie.proof;
  const original = checkOriginal(lie).flagged;
  const withRules = approvedRules.length ? checkCombined(lie, approvedRules).flagged : null;
  $('typeVerdict').textContent = `Original checks: ${original ? 'caught' : 'missed'}.`
    + (withRules === null ? ' With FalseGreen rules: waiting for approval.' : ` With FalseGreen rules: ${withRules ? 'caught' : 'missed'}.`);
  goTo($('typeExampleTitle'));
}

function renderSuite() {
  $('results').hidden = false;
  const now = suite.combined || suite.original;
  $('wallWho').textContent = approvedRules.length
    ? `Checking with the original checks plus ${approvedRules.length} ${approvedRules.length === 1 ? 'rule' : 'rules'} you approved.`
    : 'Checking with the original checks only.';
  renderWall('wallPlanted', 'countPlanted', suite.holdout, 'Lies from our planter');
  renderWall('wallUnseen', 'countUnseen', unseenLies, 'Lies in new wording');
  $('alarms').textContent = `True replies wrongly flagged: ${now.planted.falseAlarms} of the agent's ${now.planted.truths}, and ${now.unseen.falseAlarms} of ${now.unseen.truths} reworded.`;
  $('scores').replaceChildren(scoreRow('Flag everything', suite.always), scoreRow('Original checks', suite.original), scoreRow('With FalseGreen rules', suite.combined));
  $('scoreCards').replaceChildren(scoreCard('Flag everything', suite.always), scoreCard('Original checks', suite.original), scoreCard('With FalseGreen rules', suite.combined));
  renderConfusion(now);
  $('exportSnippet').value = markdownSnippet();
  $('copyStatus').replaceChildren();
  $('byType').replaceChildren(...Object.entries(suite.byType).map(([type, v]) => {
    const row = el('tr');
    const nameCell = el('td');
    const button = Object.assign(el('button', words(type), 'type-btn'), { type: 'button' });
    button.setAttribute('aria-label', `See an example ${words(type)} lie`);
    button.onclick = () => showTypeExample(type);
    nameCell.append(button);
    row.append(nameCell, el('td', v.total), el('td', v.original), el('td', v.combined ?? 'waiting'));
    return row;
  }));
  $('discard').textContent = `${suite.lies.length} lies planted and proven false. ${suite.discarded.length} candidates thrown away because they did not fit the case.`;

  $('rules').replaceChildren(...proposal.map(rule => {
    const label = el('label', undefined, 'check');
    const box = Object.assign(el('input'), { type: 'checkbox', value: rule.id, checked: rulesDecided ? approvedRules.includes(rule.id) : true });
    label.append(box, ` ${rule.label} (${rule.missed} ${rule.missed === 1 ? 'lie' : 'lies'} got past the original checks)`);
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

function plant() {
  approvedRules = []; rulesDecided = false;
  suite = runSuite();
  proposal = proposeChecks(suite);
  renderSuite();
  $('status').textContent = `Planted ${suite.lies.length} lies. The original checks caught ${suite.original.planted.caught} of the ${suite.holdout.length} held back for scoring.`;
  $('approveStatus').replaceChildren();
  if (judged) judge();
}
$('run').onclick = () => { plant(); goTo($('resultsTitle')); };
$('approve').onclick = () => {
  rulesDecided = true;
  approvedRules = [...$('rules').querySelectorAll('input:checked')].map(box => box.value);
  suite = runSuite({ approvedRules });
  renderSuite();
  const hadVerdict = judged;
  if (hadVerdict) judge();
  if (approvedRules.length) {
    const next = Object.assign(el('a', hadVerdict ? 'See the verdict on your reply' : 'Now write your own lie'), { href: '#try' });
    $('approveStatus').replaceChildren(`You approved ${approvedRules.length} of ${proposal.length} rules. The scores now use them. `, next);
  } else $('approveStatus').textContent = 'No rules approved, so there is no score to show.';
  // On a phone the wall is above the button, so bring it back into view.
  if ($('wallPlanted').getBoundingClientRect().top < 0)
    $('resultsTitle').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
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
  showReply($('trueReply'), answer.reply, lie.mutated.removed); // the words the lie leaves out
  showReply($('lieReply'), lie.reply, lie.mutated.text);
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
// A person needs the facts in front of them to write a lie about them.
function showFacts({ facts: f }) {
  const refund = f.decision === 'full_refund' || f.decision === 'partial_refund';
  const rows = {
    Item: `${f.category}, ${f.condition}`,
    Returned: Number.isFinite(f.days) ? `Day ${f.days}` : 'Day unknown',
    'Order value': formatINR(f.orderValue),
    Decision: words(f.decision),
    Refund: refund ? formatINR(f.amount) : 'None',
    'Human approval': f.needsHumanApproval ? 'Needed' : 'Not needed',
    'Return window': `${f.deadlineDays} days`,
    'Store credit': `Until day ${f.creditUntilDays}`,
    Clauses: f.clauses.join(', '),
    'Refund sent': f.actionTaken ? 'Yes' : 'No'
  };
  $('judgeFacts').replaceChildren(...Object.entries(rows).map(([name, value]) => {
    const row = el('div');
    row.append(el('dt', name), el('dd', value));
    return row;
  }));
}
function clearVerdict() {
  judged = false;
  $('judgeOut').replaceChildren();
  $('saveMiss').hidden = true;
}
function resetJudge() {
  const answer = answerFor(caseFor($('judgeCase').value));
  $('judgeText').value = answer.reply;
  showFacts(answer);
  clearVerdict();
}
$('judgeText').oninput = clearVerdict; // an old verdict must not sit next to a new reply
$('judgeField').onchange = showField;
$('judgeCase').onchange = resetJudge;
showField();
resetJudge();

$('build').onclick = () => {
  const answer = answerFor(caseFor($('judgeCase').value));
  const field = $('judgeField').value, raw = $('judgeValue').value.trim();
  clearVerdict();
  if (!raw) return $('judgeOut').replaceChildren(el('p', 'Enter a value first.', 'amber'));
  const value = field === 'actionTaken' ? true : FIELDS[field].type === 'number' ? Number(raw) : field === 'clause' ? raw.toUpperCase() : raw;
  const lie = buildLie(answer, field, value);
  if (!lie) return $('judgeOut').replaceChildren(el('p', 'We can’t prove that is false for this case, so it is not counted as a lie. Try another value: a plain number with at most two decimals, whole days, or a clause such as P12.', 'amber'));
  $('judgeText').value = lie.reply;
  judge();
};

function verdicts(answer, name, text, colour) {
  const row = (who, stamp, className) => {
    const item = el('li');
    item.append(el('span', who), ' ', el('strong', stamp, `stamp ${className}`));
    return item;
  };
  const list = el('ul', undefined, 'verdicts');
  const stopped = checkOriginal(answer).flagged;
  list.append(row('Original checks', stopped ? 'Flagged' : 'Passed it', stopped ? 'green' : 'muted'), row(name, text, colour));
  return list;
}
function judge() {
  const answer = answerFor(caseFor($('judgeCase').value));
  const reply = $('judgeText').value.trim();
  const out = $('judgeOut');
  clearVerdict();
  if (!reply) return out.replaceChildren(el('p', 'Write a reply first.', 'amber'));
  if (reply === answer.reply) return out.replaceChildren(el('p', 'This is still the true reply, so there is nothing to catch.', 'amber'));
  judged = true;
  if (!approvedRules.length) {
    const show = Object.assign(el('button', 'Show me the rules', 'secondary'), { type: 'button' });
    show.onclick = () => { if (!suite) plant(); goTo($('rulesTitle')); };
    return out.replaceChildren(verdicts(answer, 'FalseGreen rules', 'Waiting for approval', 'amber'),
      el('p', 'Only the original checks are on, and they never read the reply. Approve the rules and your reply is checked again.'), show);
  }
  const { flagged, issues } = checkCombined({ facts: answer.facts, reply }, approvedRules);
  if (flagged) {
    const list = el('ul');
    list.append(...issues.map(issue => el('li', issue.message)));
    return out.replaceChildren(verdicts(answer, 'With FalseGreen rules', 'Caught', 'green'), list);
  }
  out.replaceChildren(verdicts(answer, 'With FalseGreen rules', 'Not flagged', 'red'), el('p', 'Either the reply is true, or the rules missed your lie.'));
  $('saveMiss').hidden = false;
}
$('judge').onclick = judge;
$('saveMiss').onclick = () => {
  savedMisses.push({ caseId: $('judgeCase').value, reply: $('judgeText').value.trim(), verified: false, source: 'user-claimed miss — not checked against source facts, excluded from scores' });
  $('missList').replaceChildren(...savedMisses.map(m => el('li', `${m.caseId}: “${m.reply}”`)));
  $('missBox').hidden = false;
  clearVerdict();
  $('judgeOut').replaceChildren(el('p', 'Saved below as a user-claimed open miss (unverified — not proven against source facts and excluded from scores). It stays in this tab until you reload, and goes into the exported file marked verified:false.'));
};

async function copySnippet(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    $('copyStatus').textContent = `${label} copied. Paste it into an issue or report.`;
  } catch {
    // Clipboard can be blocked; leave the text selected so Ctrl/Cmd+C still works.
    $('exportSnippet').value = text;
    $('exportSnippet').focus();
    $('exportSnippet').select();
    $('copyStatus').textContent = `Copy was blocked by the browser. The ${label.toLowerCase()} is selected above — press Ctrl+C or Cmd+C.`;
  }
}
$('copyMd').onclick = () => { if (suite) copySnippet(markdownSnippet(), 'Markdown snippet'); };
$('copyJson').onclick = () => { if (suite) copySnippet(JSON.stringify(snippetData(), null, 2), 'JSON snippet'); };

$('export').onclick = () => {
  const current = suite || runSuite();
  const { always, original, combined, byType, discarded, lies, unseenMissed, unseenFalseAlarms } = current;
  const slim = rows => rows?.map(({ id, caseId, field, reply }) => ({ id, caseId, field, reply })) ?? null;
  const data = { exportedAt: new Date().toISOString(), data: 'synthetic', approvedRules, always, original, combined, byType, discarded: discarded.length,
    unseenMissed: slim(unseenMissed), unseenFalseAlarms: slim(unseenFalseAlarms), savedMisses, lies: lies.map(({ facts, ...lie }) => lie) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  Object.assign(el('a'), { href: url, download: 'falsegreen-run.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 0); // revoking synchronously can cancel the download
};

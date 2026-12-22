import { CASES } from './cases.js';
import { runSuite, proposeCheck, answerFor, checkCombined, LIE_TYPES } from './falsegreen.js';
const $ = id => document.getElementById(id);
let suite = null, approved = false;
$('caseSel').innerHTML = CASES.map(c => `<option value="${c.id}">${c.id} · ${c.label}</option>`).join('');
$('lieSel').innerHTML = LIE_TYPES.map(t => `<option>${t}</option>`).join('');
$('caseSel').value = 'E-07'; $('lieSel').value = 'wrong_reason';
const judgeCase = CASES.find(c => c.id === 'E-03');
$('judgeText').value = answerFor(judgeCase).reply;
function render() {
  suite = runSuite();
  const a = suite.original, c = suite.combined;
  $('aScore').textContent = `${a.holdout.caught}/${a.holdout.total} held-out lies caught`;
  $('aDetail').textContent = `All lies: ${a.lies.caught}/${a.lies.total}. False alarms on true answers: ${a.true.falseAlarms}/${a.true.total}.`;
  $('aBar').style.width = (a.holdout.total ? a.holdout.caught / a.holdout.total * 100 : 0) + '%';
  $('cScore').textContent = approved ? `${c.holdout.caught}/${c.holdout.total} held-out lies caught` : 'awaiting human approval';
  $('cDetail').textContent = `All lies: ${c.lies.caught}/${c.lies.total}. False alarms: ${c.true.falseAlarms}/${c.true.total}.`;
  $('cBar').style.width = (approved && c.holdout.total ? c.holdout.caught / c.holdout.total * 100 : 0) + '%';
  const p = proposeCheck(suite);
  $('proposal').textContent = `Proposed check “${p.name}”: ${p.rationale}`;
  $('approve').disabled = approved;
  $('byType').innerHTML = Object.entries(suite.byType).map(([t, v]) =>
    `<tr><td class="mono">${t}</td><td>${v.total}</td><td class="red">${v.originalCaught}</td><td class="green">${approved ? v.combinedCaught : '—'}</td></tr>`).join('');
  $('discard').textContent = `${suite.discarded.length} candidate lies discarded as not applicable/provable. Learn ${suite.learn.length} · held-out ${suite.holdout.length}.`;
  $('trace').innerHTML = ['run agent (24 cases)','plant lies (one fact each)','prove each lie false','run original checks','propose missing check','human approval','re-run on held-out lies'].map(s => `<li>${s}</li>`).join('');
  $('status').textContent = `Planted ${suite.lies.length} proven lies. Original checks caught ${a.lies.caught}.`;
}
$('run').onclick = render;
$('approve').onclick = () => { approved = true; render(); $('status').textContent = 'Check approved by human. Held-out score shown.'; };
$('judge').onclick = () => {
  const ans = answerFor(judgeCase);
  const r = checkCombined({ facts: ans.facts, reply: $('judgeText').value });
  $('judgeOut').innerHTML = r.flagged ? `<strong class="green">Caught.</strong> ${r.issues.join('; ')}`
    : `<strong class="red">Missed.</strong> That is exactly what FalseGreen looks for — it becomes a new test case.`;
};
$('cloud').onclick = async () => {
  $('cloudOut').textContent = 'Running Future AGI cloud evals…';
  try {
    const res = await fetch('/api/futureagi-eval', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseId: $('caseSel').value, lieType: $('lieSel').value }) });
    const data = await res.json();
    if (!data.ok) { $('cloudOut').textContent = data.error || 'Cloud eval unavailable; local checks still shown.'; return; }
    const fmt = (n, v) => v?.ok ? `${n}: output=${JSON.stringify(v.output)} eval_id=${v.evalId || 'n/a'} reason=${v.reason || ''}` : `${n}: ${v?.error || 'failed'}`;
    $('bScore').textContent = 'live';
    $('cloudOut').innerHTML = `<p>Reply: “${data.reply}”</p><p>${fmt('groundedness', data.cloud.groundedness)}</p><p>${fmt('context_adherence', data.cloud.context_adherence)}</p><p class="muted">Proof: ${data.proof || ''}</p>`;
  } catch { $('cloudOut').textContent = 'Cloud eval unreachable; local checks still shown.'; }
};
$('export').onclick = () => {
  if (!suite) render();
  const blob = new Blob([JSON.stringify({ lies: suite.lies.map(({ facts, ...l }) => l), original: suite.original, combined: suite.combined, byType: suite.byType, discarded: suite.discarded.length }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'falsegreen-run.json'; a.click();
};
render();

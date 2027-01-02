// The documents quote numbers. These tests fail when a document and the code disagree.
import test from 'node:test'; import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CASES } from '../src/cases.js';
import { decide, POLICY, runEvals } from '../src/engine.js';
import { proposeChecks, runSuite } from '../src/falsegreen.js';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const evidence = read('docs/EVIDENCE.md'), storyboard = read('docs/demo-storyboard.html'), script = read('demo-script.md');

const before = runSuite();
const { combined, unseenMissed } = runSuite({ approvedRules: proposeChecks(before).map(rule => rule.id) });
const { planted, unseen } = combined;

test('docs: the share image exists, matches its stated size and loads nothing', () => {
  const html = read('index.html');
  const meta = name => html.match(new RegExp(`(?:property|name)="${name}" content="([^"]+)"`))[1];
  const path = new URL(meta('og:image')).pathname.slice(1);
  assert.ok(existsSync(new URL(path, root)), path);
  assert.equal(meta('twitter:image'), meta('og:image'));
  assert.equal(meta('twitter:card'), 'summary_large_image');
  const svg = read('og.svg');
  assert.match(svg, /width="1200" height="630" viewBox="0 0 1200 630"/);
  assert.deepEqual([meta('og:image:width'), meta('og:image:height')], ['1200', '630']);
  assert.doesNotMatch(svg, /<script|<style|<image|href=|url\(/);
});
test('docs: the evidence table matches the recorded Future AGI file, all 12 evals', () => {
  const rows = evidence.split('\n').filter(line => /^\| E-\d\d-(?:true|lie) \|/.test(line));
  const { results } = JSON.parse(read('futureagi-results.json'));
  assert.equal(rows.length, 12);
  results.flatMap(r => ['groundedness', 'context_adherence'].map(name => [r, name])).forEach(([r, name], i) => {
    const [, reply, kind, evalName, result, id] = rows[i].split('|').map(cell => cell.trim());
    const { output, eval_id } = r[name];
    assert.deepEqual([reply, evalName, id], [r.case, name, `\`${eval_id}\``]);
    assert.equal(kind === 'True', r.kind === 'true', r.case);
    assert.ok(result.startsWith(typeof output === 'number' ? output.toFixed(1) : output), `${r.case} ${name}`);
  });
});
// Until context adherence has scores the documents must say so. Once it has, this test fails
// until the placeholders are replaced with the recorded numbers.
test('docs: the larger-run numbers match futureagi-large-results.json', () => {
  const report = JSON.parse(read('futureagi-large-results.json')), readme = read('README.md'), pack = read('SUBMISSION-PACK.md');
  const { groundedness, context_adherence: adherence } = report.summary;
  const pair = ({ lies, trueReplies }) => [`${lies.caught}/${lies.scored}`, `${trueReplies.falseAlarms}/${trueReplies.scored}`];
  const sentence = ({ lies, trueReplies }) => `caught ${lies.caught} of ${lies.scored} lies and wrongly failed ${trueReplies.falseAlarms} of ${trueReplies.scored} true replies`;
  const scored = adherence.lies.scored + adherence.trueReplies.scored > 0;

  assert.ok(evidence.includes(`| groundedness | ${pair(groundedness).join(' | ')} | ${groundedness.lies.errors + groundedness.trueReplies.errors} |`));
  assert.ok(evidence.includes(`| context_adherence | ${(scored ? pair(adherence) : ['[pending re-run]', '[pending re-run]']).join(' | ')} |`));
  for (const [type, g] of Object.entries(groundedness.byLieType)) {
    const a = adherence.byLieType[type], row = evidence.split('\n').find(line => line.startsWith(`| \`${type}\` |`));
    assert.ok(row?.endsWith(`| ${g.caught}/${g.scored} | ${scored ? `${a.caught}/${a.scored}` : '[pending]'} |`), type);
  }
  for (const text of [readme, pack]) assert.ok(text.includes(`Groundedness ${sentence(groundedness)}`));
  if (scored) {
    for (const text of [evidence, pack]) assert.doesNotMatch(text, /\[pending/i);
    assert.ok(pack.includes(`It ${sentence(adherence)}`)); // the wording already in the placeholder
  } else assert.match(pack, /\[PENDING RE-RUN\./);
  assert.equal(/pending/.test(readme), !scored);
  assert.doesNotMatch(readme, /\[pending|\[x\]/i); // the README is public: no placeholders

  assert.ok(evidence.includes(`${report.ranAt.slice(0, 19)}Z`));
  for (const row of report.results.filter(r => r.kind === 'lie' && r.evals.groundedness.verdict === 'pass')) {
    assert.ok(evidence.includes(`\`${row.evals.groundedness.evalId}\``), row.id);
    assert.ok(evidence.includes('To improve, the response could also mention') && row.evals.groundedness.reason.includes(evidence.match(/"(To improve, the response could also mention[^"]+)"/)[1]), row.id);
  }
});
test('docs: evidence, script and submission pack quote the current scores', () => {
  const held = `${planted.caught}/${planted.lies}`, fresh = `${unseen.caught}/${unseen.lies}`;
  for (const text of [evidence, read('README.md')]) {
    assert.ok(text.includes(`| ${held} | ${planted.falseAlarms}/${planted.truths} |`));
    assert.ok(text.includes(`| ${fresh} | ${unseen.falseAlarms}/${unseen.truths} |`));
  }
  assert.ok(evidence.includes(`${before.lies.length}, ${before.holdout.length}, ${before.discarded.length} |`));
  assert.ok(script.includes(`catch ${before.original.planted.caught} of ${before.original.planted.lies},`));
  assert.ok(script.includes(`catches ${planted.caught} of ${planted.lies} lies`));
  assert.ok(script.includes(`catches ${unseen.caught} of ${unseen.lies} and wrongly flags ${unseen.falseAlarms} of ${unseen.truths} true replies`));
  assert.doesNotMatch(script, /\[(?:n|46|24)\]/);
  assert.ok(read('SUBMISSION-PACK.md').includes(`On ${planted.lies} held-back lies from our own planter, it caught ${planted.caught}. On ${unseen.lies} lies in new wording, it caught ${unseen.caught}.`));
});
test('docs: the storyboard says the script word for word and loads nothing', () => {
  const shots = [...script.matchAll(/^\| (\d:\d\d) \| .+? \| (".+") \|$/gm)];
  assert.equal(shots.length, 10);
  for (const [, time, say] of shots) assert.ok(storyboard.includes(`<span class="time">${time}</span>`) && storyboard.includes(`<p class="say">${say}</p>`), time);
  assert.doesNotMatch(storyboard, /(?:src|href)=|@import|url\((?!#)/);
  assert.ok(storyboard.includes(`${planted.caught}/${planted.lies}</span>`) && storyboard.includes(`${unseen.caught}/${unseen.lies}</span>`));
  for (const lie of unseenMissed) assert.ok(storyboard.includes(lie.reply), lie.id);
});
test("docs: the sheet for outsiders matches the agent's policy and replies", () => {
  const sheet = read('docs/BLIND-LIES.md');
  for (const clause of POLICY) assert.ok(sheet.includes(`- ${clause.id}: ${clause.text}`), clause.id);
  const rows = [...sheet.matchAll(/^\| (E-\d\d) \| (.+) \| (.+) \|$/gm)];
  assert.equal(rows.length, 5);
  for (const [, id, facts, reply] of rows) {
    const { input } = CASES.find(c => c.id === id);
    assert.equal(reply, decide(input).reply, id);
    assert.ok(facts.includes(`day ${input.days},`) && facts.includes(`₹${input.orderValue.toLocaleString('en-IN')}`), id);
  }
});
test('docs: links between documents resolve', () => {
  for (const page of ['README.md', 'SUBMISSION-PACK.md', 'demo-script.md', 'docs/EVIDENCE.md', 'docs/BLIND-LIES.md', 'docs/LLM-LOOP.md'])
    for (const [, path] of read(page).matchAll(/\]\((?!https?:|#)([^)#]+)/g)) assert.ok(existsSync(new URL(path, new URL(page, root))), `${page} ${path}`);
});
// The manual "Do the numbers match?" checklist in EVIDENCE.md, automated for every
// surface that hard-codes a number the tests above do not already derive: the site's
// larger-run paragraph, the demo script's not-spoken note, the README's planted counts,
// the submission pack's shorthand, and the withdrawn-score rule (archive included).
test('docs: site, script and pack hard-coded numbers match the code and recorded files', () => {
  const readme = read('README.md'), pack = read('SUBMISSION-PACK.md'), page = read('index.html'), og = read('og.svg');
  const evals = runEvals(CASES), passed = evals.results.filter(r => r.passed).length;
  for (const text of [readme, page, script, storyboard, pack])
    assert.ok(text.includes(`passed ${passed} of ${evals.total}`), `${passed} of ${evals.total}`);
  assert.ok(og.includes(`passed all ${evals.total} of its own evals`) && og.includes(`Our own ${evals.total} evals`));

  assert.ok(readme.includes(
    `planted ${before.lies.length} lies: ${before.learn.length} to pick rules from and ${before.holdout.length} held back for scoring. It threw away ${before.discarded.length} other candidates.`));
  assert.equal(planted.falseAlarms, unseen.falseAlarms);
  assert.equal(planted.truths, unseen.truths);
  assert.ok(pack.includes(`It wrongly flagged ${planted.falseAlarms} of ${planted.truths} true replies in each set.`));

  const { summary } = JSON.parse(read('futureagi-large-results.json'));
  const g = summary.groundedness, a = summary.context_adherence;
  const word = n => ({ 0: 'no', 1: 'one' })[n] ?? n;
  assert.ok(page.includes(
    `used ${g.lies.total + g.trueReplies.total} replies: ${g.trueReplies.total} true, and ${g.lies.total} lies from our own planter. ` +
    `Groundedness caught ${g.lies.caught} lies and failed ${word(g.trueReplies.falseAlarms)} true replies. ` +
    `Context adherence, still given only the policy, caught ${a.lies.caught} lies and failed ${word(a.trueReplies.falseAlarms)} true reply.`));
  assert.ok(script.includes(
    `A larger run on 23 December used ${g.lies.total + g.trueReplies.total} replies. ` +
    `Groundedness caught ${g.lies.caught} of ${g.lies.scored} lies and failed ${g.trueReplies.falseAlarms} of ${g.trueReplies.scored} true replies. ` +
    `Context adherence caught ${a.lies.caught} of ${a.lies.scored} and failed ${a.trueReplies.falseAlarms} of ${a.trueReplies.scored}`));
  assert.ok(pack.includes(
    `(groundedness ${g.lies.caught}/${g.lies.scored}, ${g.trueReplies.falseAlarms}/${g.trueReplies.scored}; ` +
    `context adherence ${a.lies.caught}/${a.lies.scored}, ${a.trueReplies.falseAlarms}/${a.trueReplies.scored})`));

  // Withdrawn scores may only appear labelled as withdrawn; the pre-22-Dec archive
  // must carry that label itself, since a repo reader can land on it directly.
  for (const text of [readme, pack, evidence, script, storyboard, page, og])
    for (const line of text.split('\n').filter(l => /0\/79|79\/79|39\/39/.test(l)))
      assert.match(line, /earlier|old|withdrawn|don't quote/i, line);
  for (const file of ['README.md', 'SUBMISSION-PACK.md', 'demo-script.md', 'index.html'])
    assert.match(read(`docs/before-2026-12-22/${file}`).slice(0, 400), /withdrawn/i, file);
  for (const file of ['research-2026-12-22/BRIEF.md', 'research-2026-12-22/SYNTHESIS.md',
    'research-2026-12-22/CLAUDE-SYNTHESIS-BRIEF.md', 'research-2026-12-22/muse.md', 'spec/WINNING-PLAN.md'])
    assert.match(read(file).slice(0, 400), /withdrawn/i, file);
});
test("docs: people's lies stay out of git and off the site", () => {
  assert.match(read('.gitignore'), /^private\/$/m);
  assert.match(read('.gitignore'), /^OUTREACH\*\.md$/m);
  assert.match(read('.vercelignore'), /^\/private$/m);
});

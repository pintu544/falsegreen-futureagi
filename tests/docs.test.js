// The documents quote numbers. These tests fail when a document and the code disagree.
import test from 'node:test'; import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CASES } from '../src/cases.js';
import { decide, POLICY } from '../src/engine.js';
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
test("docs: people's lies stay out of git and off the site", () => {
  assert.match(read('.gitignore'), /^private\/$/m);
  assert.match(read('.vercelignore'), /^\/private$/m);
});

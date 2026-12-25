import test from 'node:test'; import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const pages = ['index.html', '404.html', 'privacy.html', 'terms.html'];
const html = read('index.html'), app = read('src/app.js'), css = read('styles.css');
const idsIn = text => [...text.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const { headers } = JSON.parse(read('vercel.json'));
const siteHeaders = Object.fromEntries(headers.find(h => h.source === '/(.*)').headers.map(h => [h.key, h.value]));

test('every id the app uses is on the page, once', () => {
  const ids = idsIn(html);
  assert.equal(new Set(ids).size, ids.length);
  const used = [...app.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]);
  used.push(...[...app.matchAll(/renderWall\('([^']+)', '([^']+)'/g)].flatMap(m => [m[1], m[2]]));
  for (const id of used) assert.ok(ids.includes(id), id);
});
test('ids from the page before the redesign (commit 3edf29b) still exist', () => {
  const ids = idsIn(html);
  for (const id of ['run', 'export', 'status', 'results', 'scores', 'unseenBox', 'unseenSummary', 'unseenList', 'rules', 'approve', 'approveStatus',
    'byType', 'discard', 'caseSel', 'lieSel', 'trueReply', 'lieReply', 'proof', 'lieOriginal', 'cloud', 'cloudOut', 'judgeCase', 'judgeField',
    'judgeValue', 'build', 'judgeText', 'judge', 'saveMiss', 'judgeOut', 'missBox', 'missList']) assert.ok(ids.includes(id), id);
});
test('in-page links, labels and local files resolve', () => {
  for (const page of pages) {
    const text = read(page), ids = idsIn(text);
    for (const [, id] of text.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), `${page} #${id}`);
    for (const [, id] of text.matchAll(/aria-labelledby="([^"]+)"/g)) assert.ok(ids.includes(id), `${page} ${id}`);
    for (const [, path] of text.matchAll(/(?:href|src)="\/([^"#]+)"/g))
      assert.ok(existsSync(new URL(path, root)) || existsSync(new URL(`${path}.html`, root)), `${page} /${path}`);
  }
});
test('every page has a language, a title, one h1, a main landmark and a skip link', () => {
  for (const page of pages) {
    const text = read(page);
    assert.match(text, /<html lang="en">/, page);
    assert.match(text, /<title>[^<]+<\/title>/, page);
    assert.equal(text.match(/<h1/g).length, 1, page);
    assert.equal(text.match(/<main /g).length, 1, page);
    assert.match(text, /<a class="skip" href="#main">/, page);
  }
});
test('the pages obey the Content-Security-Policy: nothing inline, nothing third-party', () => {
  assert.doesNotMatch(siteHeaders['Content-Security-Policy'], /unsafe|\*|https?:/);
  for (const page of pages) {
    const text = read(page);
    assert.doesNotMatch(text, /\sstyle="|<style|\son[a-z]+="/, page);
    for (const [tag] of text.matchAll(/<script[^>]*>/g)) assert.match(tag, /src="\/|application\/ld\+json/, page);
    assert.doesNotMatch(text, /(?:src|rel="stylesheet" href)="https?:/, page);
  }
  assert.doesNotMatch(css, /@import|url\(/);
});
test('all animation sits behind prefers-reduced-motion', () => {
  const [before] = css.split('@media (prefers-reduced-motion: no-preference)');
  assert.notEqual(before, css);
  assert.doesNotMatch(before, /animation|transition/);
});
test('structured data, canonical, sitemap and robots agree on the address', () => {
  const home = html.match(/rel="canonical" href="([^"]+)"/)[1];
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]).url, home);
  assert.equal(html.match(/property="og:url" content="([^"]+)"/)[1], home);
  const sitemap = read('sitemap.xml');
  for (const path of ['', 'privacy', 'terms']) assert.ok(sitemap.includes(`<loc>${home}${path}</loc>`), path);
  assert.ok(read('robots.txt').includes(`Sitemap: ${home}sitemap.xml`));
});
test('above the fold there is one primary action; writing a lie comes after the first result', () => {
  const [beforeResults, results] = html.split('id="results"');
  assert.match(beforeResults, /id="run"[^>]*>Plant the lies</);
  assert.doesNotMatch(beforeResults, /href="#try"/);
  assert.match(results, /href="#try"[^>]*>Now write your own lie</);
});
test('results carry a 2x2, mobile cards, a copyable snippet and plain-then-technical terms', () => {
  for (const id of ['confusionGrid', 'confusionTitle', 'confusionNote', 'scoreCards', 'exportSnippet', 'copyMd', 'copyJson', 'copyStatus', 'typeExample'])
    assert.ok(idsIn(html).includes(id), id);
  assert.match(html, /id="exportSnippet"[^>]*readonly/);
  assert.match(html, /caught is recall; true replies flagged are false positives/);
  assert.match(css, /@media \(max-width: 639px\) \{[^}]*\.scores-table \{ display: none; \}[^}]*\.score-cards \{ display: block; \}/s);
  assert.match(app, /lies caught/);
  assert.match(app, /markdownSnippet/);
});
test('the recorded Future AGI table matches the recorded file', () => {
  const rows = html.split('id="recorded"')[1].match(/<tbody>([\s\S]+?)<\/tbody>/)[1].trim().split('\n');
  const { results } = JSON.parse(read('futureagi-results.json'));
  assert.equal(rows.length, results.length);
  results.forEach((r, i) => {
    assert.ok(rows[i].includes(r.reply), r.case);
    assert.ok(rows[i].includes(`<td>${r.groundedness.output}</td><td>${r.context_adherence.output.toFixed(1)}</td>`), r.case);
    assert.equal(rows[i].includes('>True.<'), r.kind === 'true', r.case);
  });
});

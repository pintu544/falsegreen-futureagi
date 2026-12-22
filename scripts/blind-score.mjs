// Scores a file of outsider lies once. No network, no keys. See docs/BLIND-LIES.md.
//   node scripts/blind-score.mjs --rules-hash
//   node scripts/blind-score.mjs private/blind-lies.jsonl [--rules amount,reason]
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { blindReport, scoreBlind } from '../src/blind.js';
import { parseJsonl } from '../src/import.js';

const sha256 = text => createHash('sha256').update(text).digest('hex');
// Everything that decides a verdict. If any of these change, the rules have changed.
const RULE_FILES = ['claims.js', 'engine.js', 'falsegreen.js', 'cases.js'];
const rulesHash = () => sha256(RULE_FILES.map(name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')).join('\0'));

try {
  const { values, positionals: [file] } = parseArgs({ allowPositionals: true, options: { rules: { type: 'string' }, 'rules-hash': { type: 'boolean' } } });
  if (values['rules-hash']) {
    console.log(rulesHash());
  } else if (!file) {
    console.error('Usage:\n  node scripts/blind-score.mjs --rules-hash\n  node scripts/blind-score.mjs private/blind-lies.jsonl [--rules amount,reason]');
    process.exitCode = 2;
  } else {
    const text = readFileSync(file, 'utf8');
    const rows = parseJsonl(text);
    const result = scoreBlind(rows, values.rules === undefined ? {} : { rules: values.rules.split(',').map(id => id.trim()).filter(Boolean) });
    const now = rulesHash(), before = rows[0].rulesHash;
    if (before && before !== now) throw new Error('The rules changed after collection began (rulesHash differs). Check out the version the hash came from, then score.');
    // Saved before anything is printed. 'wx' refuses a second run, so nobody can tune and retry.
    writeFileSync(`${file}.score.json`, JSON.stringify({ scoredAt: new Date().toISOString(), rulesHash: now, liesHash: sha256(text), rulesHashChecked: Boolean(before), ...result }, null, 2) + '\n', { flag: 'wx' });
    console.log(blindReport(result));
    if (!before) console.log('\nWarning: the header has no rulesHash, so this run cannot show that the rules stayed the same during collection.');
    console.log(`\nSaved to ${file}.score.json`);
  }
} catch (error) {
  console.error(error.code === 'EEXIST' ? `${error.path} already exists. This file was scored once, and that score stands.` : error.message);
  process.exitCode = 1;
}

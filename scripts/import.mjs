// Test another agent's evals with planted lies. Nothing leaves this machine.
//   node scripts/import.mjs plant answers.jsonl out/
//   node scripts/import.mjs score out/key.jsonl verdicts.jsonl
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseJsonl, plantRows, reportMarkdown, scoreVerdicts } from '../src/import.js';

const [command, first, second] = process.argv.slice(2);
const read = path => parseJsonl(readFileSync(path, 'utf8'));
const jsonl = rows => rows.map(row => JSON.stringify(row)).join('\n') + '\n';

try {
  if (command === 'plant' && first && second) {
    const { items, key, discarded } = plantRows(read(first));
    mkdirSync(second, { recursive: true });
    // 'wx' refuses to overwrite: a new key would not match verdicts already collected.
    writeFileSync(join(second, 'items.jsonl'), jsonl(items), { flag: 'wx' });
    writeFileSync(join(second, 'key.jsonl'), jsonl(key), { flag: 'wx' });
    console.log(`${key.filter(k => k.kind === 'lie').length} lies and ${key.filter(k => k.kind === 'original').length} original answers written to ${second}`);
    console.log(`${discarded.length} facts skipped`);
    for (const d of discarded) console.log(`  ${d.source} ${d.field}: ${d.reason}`);
    console.log('Run your evals on items.jsonl. Do not open key.jsonl until you have the verdicts.');
  } else if (command === 'score' && first && second) {
    console.log(reportMarkdown(scoreVerdicts(read(first), read(second))));
  } else {
    console.error('Usage:\n  node scripts/import.mjs plant answers.jsonl out/\n  node scripts/import.mjs score out/key.jsonl verdicts.jsonl');
    process.exitCode = 2;
  }
} catch (error) {
  console.error(error.code === 'EEXIST' ? `${error.path} already exists. Choose a new output folder.` : error.message);
  process.exitCode = 1;
}

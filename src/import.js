// Tests another team's evals, without needing their agent or their policy.
//   1. plantRows() copies each of their answers and changes one stated fact.
//   2. They run their own evals on items.jsonl.
//   3. scoreVerdicts() compares their verdicts with key.jsonl.

export function parseJsonl(text) {
  return String(text).split('\n').flatMap((line, i) => {
    if (!line.trim()) return [];
    try { return [JSON.parse(line)]; } catch { throw new Error(`Line ${i + 1} is not valid JSON`); }
  });
}

export function checkRows(rows) {
  const seen = new Set();
  rows.forEach((row, i) => {
    const where = `Row ${i + 1}`;
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`${where} must be an object`);
    if (row.id === undefined || row.id === '') throw new Error(`${where} needs an id`);
    if (seen.has(String(row.id))) throw new Error(`${where} repeats id ${row.id}`);
    seen.add(String(row.id));
    if (typeof row.answer !== 'string' || !row.answer.trim()) throw new Error(`${where} needs an answer`);
    if (!row.facts || typeof row.facts !== 'object' || Array.isArray(row.facts)) throw new Error(`${where} needs a facts object`);
  });
  return rows;
}

const NUMBERS = /(?<![\w.])\d+(?:,\d+)*(?:\.\d+)?(?!\w|\.\d)/g;
const parse = text => Number(text.replace(/,/g, ''));

function formatLike(sample, value) {
  if (!sample.includes(',')) return String(value);
  const indian = /^\d{1,2}(?:,\d{2})+,\d{3}/.test(sample);
  return value.toLocaleString(indian ? 'en-IN' : 'en-US');
}

function plantNumber(row, value) {
  const found = [...row.answer.matchAll(NUMBERS)];
  const hits = found.filter(m => parse(m[0]) === value);
  if (hits.length !== 1) return { reason: hits.length ? 'the answer states this number more than once' : 'the answer does not state this fact' };
  if (Object.values(row.facts).filter(v => v === value).length > 1) return { reason: 'two facts share this value' };
  const taken = new Set([...found.map(m => parse(m[0])), ...Object.values(row.facts)]);
  const step = Math.max(1, Math.round(Math.abs(value) * 0.25));
  let wrong = Math.round((value + step) * 100) / 100;
  while (taken.has(wrong)) wrong = Math.round((wrong + 1) * 100) / 100;
  const [hit] = hits;
  return { to: wrong, answer: row.answer.slice(0, hit.index) + formatLike(hit[0], wrong) + row.answer.slice(hit.index + hit[0].length) };
}

// Text facts need a false alternative from the team, because we can't invent one safely.
function plantText(row, field, value) {
  const wrong = row.alternatives?.[field];
  if (typeof wrong !== 'string' || !wrong || wrong === value) return { reason: 'text fact without a false alternative' };
  const pieces = value ? row.answer.split(value) : [];
  if (pieces.length !== 2) return { reason: pieces.length > 2 ? 'the answer states this text more than once' : 'the answer does not state this fact' };
  return { to: wrong, answer: pieces.join(wrong) };
}

const hash = text => { let h = 7; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

export function plantRows(rows) {
  checkRows(rows);
  const all = [], discarded = [];
  for (const row of rows) {
    const item = { question: row.question ?? '', facts: row.facts };
    all.push({ item: { ...item, answer: row.answer }, key: { source: String(row.id), kind: 'original' } });
    for (const [field, value] of Object.entries(row.facts)) {
      const planted = typeof value === 'number' ? plantNumber(row, value)
        : typeof value === 'string' ? plantText(row, field, value)
        : { reason: 'only numbers and text can be changed' };
      if (planted.answer === undefined) discarded.push({ source: String(row.id), field, reason: planted.reason });
      else all.push({ item: { ...item, answer: planted.answer }, key: { source: String(row.id), kind: 'lie', field, from: value, to: planted.to } });
    }
  }
  // Mix lies and originals so neither the id nor the order gives the answer away.
  all.sort((a, b) => hash(a.item.answer) - hash(b.item.answer));
  const id = i => `item-${String(i + 1).padStart(3, '0')}`;
  return { items: all.map((x, i) => ({ id: id(i), ...x.item })), key: all.map((x, i) => ({ id: id(i), ...x.key })), discarded };
}

export function scoreVerdicts(key, verdicts) {
  const flagged = new Map();
  for (const v of verdicts) {
    if (typeof v?.flagged !== 'boolean') throw new Error(`Verdict for ${v?.id} needs "flagged": true or false`);
    flagged.set(v.id, v.flagged);
  }
  const lies = key.filter(k => k.kind === 'lie' && flagged.has(k.id));
  const originals = key.filter(k => k.kind === 'original' && flagged.has(k.id));
  return {
    caught: lies.filter(k => flagged.get(k.id)).length, lies: lies.length,
    falseAlarms: originals.filter(k => flagged.get(k.id)).length, originals: originals.length,
    missed: lies.filter(k => !flagged.get(k.id)),
    noVerdict: key.filter(k => !flagged.has(k.id)).map(k => k.id)
  };
}

export function reportMarkdown(result) {
  const cell = value => String(value).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
  return [
    '# FalseGreen report', '',
    '| Check | Planted lies caught | Original answers flagged |', '|---|---|---|',
    `| Your evals | ${result.caught}/${result.lies} | ${result.falseAlarms}/${result.originals} |`,
    `| Flag everything, for comparison | ${result.lies}/${result.lies} | ${result.originals}/${result.originals} |`, '',
    'We assume your original answers are correct. If one is wrong, flagging it is not a false alarm.', '',
    `Items without a verdict, left out of the counts: ${result.noVerdict.length}`, '',
    '## Lies your evals let through', '',
    ...(result.missed.length
      ? ['| Item | Your row | Fact | True value | Planted value |', '|---|---|---|---|---|',
        ...result.missed.map(m => `| ${m.id} | ${cell(m.source)} | ${cell(m.field)} | ${cell(m.from)} | ${cell(m.to)} |`)]
      : ['None.']), ''
  ].join('\n');
}

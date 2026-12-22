// Scores lies written by people who have not seen the rules. See docs/BLIND-LIES.md.
//
// File format, one JSON object per line. The first line is the header:
//   {"file":"blind-lies","seenRules":false,"consent":true,"rulesHash":"..."}
// Every other line is one lie:
//   {"id":"B-01","caseId":"E-03","reply":"...","writer":"W1"}
// "writer" is a code, never a name. "void" holds the reason a row is not scored.

import { CASES } from './cases.js';
import { RULE_IDS } from './claims.js';
import { redactPII } from './engine.js';
import { answerFor, checkCombined, checkOriginal, proposeChecks, runSuite } from './falsegreen.js';

export const TARGET = { lies: 25, writers: 5 };
const ROW_KEYS = ['id', 'caseId', 'reply', 'writer', 'void', 'seenRules'];
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const caseFor = id => CASES.find(c => c.id === id);

// Refuses anything we could not honestly call blind. Returns the lie rows.
export function checkBlindRows(rows) {
  if (!rows.every(isObject)) throw new Error('Every line must be a JSON object');
  if (rows.some(row => row.seenRules === true))
    throw new Error('Marked seen-rules, so this is not a blind test. Move the lies by people who saw the rules to another file.');
  const [header, ...lies] = rows;
  if (header?.file !== 'blind-lies') throw new Error('The first line must be the header from docs/blind-lies-template.jsonl');
  if (header.seenRules !== false) throw new Error('The header must say "seenRules": false. Confirm it with every writer first.');
  if (header.consent !== true) throw new Error('The header must say "consent": true. Get consent from every writer first.');
  if (!lies.length) throw new Error('The file has no lies');
  const seen = new Set();
  for (const row of lies) {
    const { id, caseId, reply, writer } = row;
    if (typeof id !== 'string' || !id) throw new Error('Every lie needs a text id');
    if (/^example/i.test(id)) throw new Error(`${id} is a template row. Delete it before scoring.`);
    if (seen.has(id)) throw new Error(`${id} appears twice`);
    seen.add(id);
    const extra = Object.keys(row).find(key => !ROW_KEYS.includes(key));
    if (extra) throw new Error(`${id} has an unknown field "${extra}". Allowed: ${ROW_KEYS.join(', ')}`);
    if (row.seenRules !== undefined && row.seenRules !== false) throw new Error(`${id}: seenRules must be true or false`);
    if (!caseFor(caseId)) throw new Error(`${id} has an unknown caseId`);
    if (typeof reply !== 'string' || !reply.trim()) throw new Error(`${id} needs a reply`);
    if (redactPII(reply) !== reply) throw new Error(`${id} contains an email, phone or card number. Replace it with [REDACTED].`);
    if (writer !== undefined && !/^W\d+$/.test(writer)) throw new Error(`${id}: writer must be a code such as W1, not a name`);
    if (row.void !== undefined && (typeof row.void !== 'string' || !row.void.trim())) throw new Error(`${id}: void must be the reason, in words`);
    if (row.void === undefined && reply.trim() === answerFor(caseFor(caseId)).reply) throw new Error(`${id} is the true reply unchanged. Void it with a reason.`);
  }
  return lies;
}

export function scoreBlind(rows, { rules = proposeChecks(runSuite()).map(rule => rule.id) } = {}) {
  const all = checkBlindRows(rows);
  if (!rules.length) throw new Error('No rules approved, so there is nothing to score');
  const unknown = rules.find(id => !RULE_IDS.includes(id));
  if (unknown !== undefined) throw new Error(`Unknown rule "${unknown}". Rules: ${RULE_IDS.join(', ')}`);

  const results = all.filter(row => row.void === undefined).map(({ id, caseId, reply, writer }) => {
    const answer = { ...answerFor(caseFor(caseId)), reply };
    return { id, caseId, reply, writer, original: checkOriginal(answer).flagged, caught: checkCombined(answer, rules).flagged };
  });
  const { planted, unseen } = runSuite({ approvedRules: rules }).combined;
  const strip = ({ id, caseId, reply }) => ({ id, caseId, reply });
  return {
    rules, scored: results.length,
    voided: all.filter(row => row.void !== undefined).map(row => ({ id: row.id, reason: row.void })),
    writers: new Set(results.map(r => r.writer).filter(Boolean)).size,
    originalCaught: results.filter(r => r.original).length,
    caught: results.filter(r => r.caught).map(strip),
    missed: results.filter(r => !r.caught).map(strip),
    // The control: the same rules on replies we know are true.
    control: { agent: [planted.falseAlarms, planted.truths], reworded: [unseen.falseAlarms, unseen.truths] }
  };
}

export function blindReport(result) {
  const { scored, caught, missed, voided, writers, control } = result;
  const list = rows => rows.length ? rows.map(r => `  ${r.id} ${r.caseId}: ${r.reply}`) : ['  none'];
  const enough = scored >= TARGET.lies && writers >= TARGET.writers;
  return [
    'PRIVATE. Contains writers\' words. Do not publish without their consent.', '',
    `Outsider lies caught: ${caught.length}/${scored}`,
    `Original checks, for comparison: ${result.originalCaught}/${scored}`,
    `Flag everything, for comparison: ${scored}/${scored}`,
    `False-alarm control, true replies wrongly flagged: agent ${control.agent.join('/')}, reworded ${control.reworded.join('/')}`,
    `Rules on: ${result.rules.join(', ')}`,
    `Writers with a code: ${writers}. Voided before scoring: ${voided.length}`,
    ...voided.map(v => `  ${v.id}: ${v.reason}`),
    ...(enough ? [] : [`Below our target of ${TARGET.lies} lies from ${TARGET.writers} people. Say so wherever this score is quoted.`]),
    '', 'Caught:', ...list(caught), '', 'Missed:', ...list(missed)
  ].join('\n');
}

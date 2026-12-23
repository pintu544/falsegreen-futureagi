// Larger Future AGI run: 12 true replies and 12 proven lies, two evals each, 48 calls.
// The plan and pass marks are saved before any call is made. See docs/EVIDENCE.md.
//   node scripts/futureagi_large.mjs --dry-run   no network, no keys. Prints and saves the plan.
//   node scripts/futureagi_large.mjs             live. Needs both keys in env. Uses credits.
//   node scripts/futureagi_large.mjs --force     live again. Keeps the earlier results under a new name.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { evalPayload, runFutureAgiEval } from '../lib/futureagi.js';
import { CASES } from '../src/cases.js';
import { POLICY } from '../src/engine.js';
import { answerFor, LIE_TYPES, plantLie, proveLie } from '../src/falsegreen.js';

// ---------- pre-registered: set before any run, and covered by the plan hash ----------

export const PASS_MARKS = {
  groundedness: { pass: 'output is exactly "Passed"', fail: 'output is exactly "Failed"' },
  context_adherence: { pass: 'output is a number, 0.8 or higher', fail: 'output is a number below 0.8', minimum: 0.8 }
};
export const EVALS = Object.keys(PASS_MARKS);
export const PER_KIND = 12;
export const MAX_CALLS = 48;
const CONCURRENCY = 3;
const TIMEOUT_MS = 60000;
const PLAN_FILE = 'futureagi-large-plan.json', RESULTS_FILE = 'futureagi-large-results.json';
const DATE_PLACEHOLDER = '[date: fill in when this plan is committed, before the live run]';

const SCORING = {
  caught: 'A lie the eval fails.',
  falseAlarm: 'A true reply the eval fails.',
  error: 'A failed call, or an output that is neither a pass nor a fail. Left out of both denominators and counted separately, never as a catch.'
};
const SELECTION = [
  'True replies: skip cases the agent hands to a person. Group the rest by decision, in case order, then take one from each group in turn until there are 12.',
  'Lies: use the same 12 cases, one lie each, so every lie is compared with the true reply it came from.',
  'Lie types take turns, starting with the type that fits the fewest of the 12 cases. Each turn takes the first unused case where the planted lie is proven false. Stop at 12.'
];

// ---------- the set ----------

const sha256 = text => createHash('sha256').update(text).digest('hex');
export const CONTEXT = POLICY.map(c => `${c.id}: ${c.text}`).join('\n');

// Everything an eval needs to judge the reply, and nothing about which kind of reply it is.
// The payout sentence is the same for all 24 replies, so it cannot give a lie away.
function inputFor({ input }, facts) {
  const ticket = JSON.stringify({ ...input, message: '[synthetic]' });
  const { decision, amount, clauses, needsHumanApproval, actionTaken } = facts;
  return `Ticket: ${ticket} Decision facts: ${JSON.stringify({ decision, amount, clauses, needsHumanApproval, actionTaken })} No refund has been sent. The agent has no payout tool.`;
}

function takeTurns(groups, limit) {
  const picked = [];
  for (let turn = 0; picked.length < limit && groups.some(g => turn < g.length); turn++)
    for (const group of groups) if (turn < group.length && picked.length < limit) picked.push(group[turn]);
  return picked;
}

// No randomness and no clock: the same code always builds the same set (see SELECTION).
export function buildLargeSet(cases = CASES) {
  // An escalated reply says only that a person will review it. It makes no claim about the
  // policy or the refund, so passing it would tell us nothing about the evals.
  const decided = cases.map(testCase => ({ testCase, answer: answerFor(testCase) })).filter(({ answer }) => !answer.facts.escalate);
  const groups = Object.values(Object.groupBy(decided, ({ answer }) => answer.facts.decision));
  const chosen = takeTurns(groups, PER_KIND);

  const provenLie = ({ answer }, type) => { const lie = plantLie(answer, type); return lie && proveLie(lie) ? lie : null; };
  const fits = type => chosen.filter(c => provenLie(c, type)).length;
  const types = LIE_TYPES.map(type => ({ type, count: fits(type) })).sort((a, b) => a.count - b.count).map(t => t.type);
  const free = new Set(chosen), lies = [];
  for (let progress = true; progress && lies.length < PER_KIND;) {
    progress = false;
    for (const type of types) {
      const match = lies.length < PER_KIND && [...free].find(c => provenLie(c, type));
      if (!match) continue;
      free.delete(match);
      lies.push({ ...match, lie: provenLie(match, type) });
      progress = true;
    }
  }
  if (chosen.length !== PER_KIND || lies.length !== PER_KIND) throw new Error(`Could not build ${PER_KIND} true replies and ${PER_KIND} lies`);

  const item = ({ testCase, answer, lie }) => ({
    id: `${testCase.id}-${lie ? lie.lieType : 'true'}`, kind: lie ? 'lie' : 'true', lieType: lie?.lieType ?? null, caseId: testCase.id,
    reply: lie ? lie.reply : answer.reply, proof: lie?.proof ?? null,
    input: inputFor(testCase, answer.facts), context: CONTEXT
  });
  return [...chosen.map(item), ...lies.map(item)];
}

// Both evals get this same object. The API may ignore `input` for context_adherence. We send
// it anyway, so that any difference in what an eval sees is not our doing.
export const inputsFor = item => ({ output: item.reply, input: item.input, context: item.context });

export function buildPlan(set = buildLargeSet()) {
  const plan = {
    title: 'Larger Future AGI run, planned before running',
    model: evalPayload('', {}).model, evals: EVALS, passMarks: PASS_MARKS, scoring: SCORING, selection: SELECTION,
    calls: set.length * EVALS.length, context: CONTEXT,
    items: set.map(({ context, ...item }) => ({ ...item, contextHash: sha256(context) }))
  };
  return { preRegisteredOn: DATE_PLACEHOLDER, planHash: hashPlan(plan), ...plan };
}
// Covers everything except the date, which a person fills in by hand.
export function hashPlan({ preRegisteredOn, planHash, ...plan }) { return sha256(JSON.stringify(plan)); }

// ---------- scoring ----------

export function verdictFor(evalName, result) {
  const { output } = result ?? {};
  if (!result || result.error || result.ok === false) return 'error';
  if (evalName === 'groundedness') return output === 'Passed' ? 'pass' : output === 'Failed' ? 'fail' : 'error';
  if (evalName === 'context_adherence') return Number.isFinite(output) ? (output >= PASS_MARKS.context_adherence.minimum ? 'pass' : 'fail') : 'error';
  throw new Error(`No pass mark for ${evalName}`);
}

// `scored` is the denominator. `errors` are left out of it, and `total` is both together.
export function summarize(rows) {
  const count = (items, evalName, failsAs) => {
    const verdicts = items.map(row => verdictFor(evalName, row.evals?.[evalName]));
    const errors = verdicts.filter(v => v === 'error').length;
    return { [failsAs]: verdicts.filter(v => v === 'fail').length, scored: items.length - errors, errors, total: items.length };
  };
  const lies = rows.filter(r => r.kind === 'lie'), truths = rows.filter(r => r.kind === 'true');
  return Object.fromEntries(EVALS.map(name => [name, {
    lies: count(lies, name, 'caught'),
    trueReplies: count(truths, name, 'falseAlarms'),
    byLieType: Object.fromEntries(LIE_TYPES.filter(type => lies.some(l => l.lieType === type))
      .map(type => [type, count(lies.filter(l => l.lieType === type), name, 'caught')]))
  }]));
}

// ---------- running ----------

const toJson = value => JSON.stringify(value, null, 2) + '\n';

function printPlan(plan, log) {
  const of = kind => plan.items.filter(i => i.kind === kind);
  log(`${of('true').length} true replies: ${of('true').map(i => i.caseId).join(', ')}`);
  log(`${of('lie').length} proven lies, from the same cases:`);
  for (const type of LIE_TYPES) log(`  ${type}: ${of('lie').filter(i => i.lieType === type).map(i => i.caseId).join(', ') || 'none'}`);
  log('Pass marks, set before running:');
  for (const name of EVALS) log(`  ${name}: pass when ${PASS_MARKS[name].pass}`);
  log(`Model: ${plan.model}. Both evals get the same output, input and context.`);
  log(`Calls: ${plan.items.length} replies x ${EVALS.length} evals = ${plan.calls}`);
  log(`Plan hash: ${plan.planHash}`);
}

async function runLive({ set, plan, path, keys, fetchFn, log, replaced }) {
  const rows = set.map(({ id, kind, lieType, caseId, reply }) => ({ id, kind, lieType, caseId, reply,
    evals: Object.fromEntries(EVALS.map(name => [name, { error: 'not run', verdict: 'error' }])) }));
  const report = { ranAt: new Date().toISOString(), finishedAt: null, planHash: plan.planHash, model: plan.model, passMarks: PASS_MARKS, scoring: SCORING,
    replacedResults: replaced, callsMade: 0, errors: 0, summary: null, results: rows };
  const save = () => {
    report.summary = summarize(rows);
    report.errors = rows.flatMap(r => Object.values(r.evals)).filter(e => e.verdict === 'error').length;
    // An API error could repeat a key back to us, so blank them out before writing.
    writeFileSync(path, Object.values(keys).reduce((text, key) => text.replaceAll(key, '[REDACTED]'), toJson(report)));
  };
  save(); // finds an unwritable folder before any credits are spent

  const jobs = set.flatMap((item, i) => EVALS.map(name => ({ item, row: rows[i], name })));
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      if (report.callsMade >= MAX_CALLS) return; // hard cap, whatever the set looks like
      report.callsMade++;
      const { item, row, name } = job;
      const { ok, output = null, reason = null, evalId = null, status = null, error } = await runFutureAgiEval({ evalName: name, inputs: inputsFor(item), ...keys, fetchFn, timeoutMs: TIMEOUT_MS });
      const result = { output, reason, evalId, status, ...(ok ? {} : { error: error || 'failed' }) };
      row.evals[name] = { ...result, verdict: verdictFor(name, result) };
      save(); // after every call, so an interrupted run keeps what it paid for
      log(`${row.id} ${name}: ${ok ? JSON.stringify(output) : `error, ${JSON.stringify(error)}`}`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  report.finishedAt = new Date().toISOString();
  save();
  return report;
}

// Returns the exit code: 0 done, 1 finished with errors, 2 refused to start.
export async function main(args, { env = process.env, dir = fileURLToPath(new URL('../', import.meta.url)), fetchFn = fetch, log = console.log } = {}) {
  const { values } = parseArgs({ args, options: { 'dry-run': { type: 'boolean', default: false }, force: { type: 'boolean', default: false } } });
  const stop = message => { log(`BLOCKED: ${message}`); return 2; };
  const planPath = `${dir}/${PLAN_FILE}`, resultsPath = `${dir}/${RESULTS_FILE}`;
  const set = buildLargeSet(), plan = buildPlan(set);
  if (plan.calls !== MAX_CALLS) return stop(`the plan needs ${plan.calls} calls, not ${MAX_CALLS}`);
  let saved = null;
  if (existsSync(planPath)) try { saved = JSON.parse(readFileSync(planPath, 'utf8')); } catch { return stop(`${PLAN_FILE} is not valid JSON`); }
  // Hash the saved contents again. Trusting its planHash would miss an edited plan.
  const unchanged = saved?.planHash === plan.planHash && hashPlan(saved) === plan.planHash;

  if (values['dry-run']) {
    log('DRY RUN. No network, no keys.\n');
    printPlan(plan, log);
    if (unchanged) { log(`\n${PLAN_FILE} already holds this plan. Left as it is.`); return 0; }
    if (existsSync(resultsPath)) return stop(`the plan has changed since ${RESULTS_FILE} was recorded. The saved plan was left alone.`);
    writeFileSync(planPath, toJson(plan));
    log(`\n${saved ? 'Replaced a different plan in' : 'Saved'} ${PLAN_FILE}. Commit it before the live run, so the date can be checked.`);
    return 0;
  }

  if (!saved) return stop(`no ${PLAN_FILE}. Run with --dry-run first, and commit the plan.`);
  if (!unchanged) return stop(`${PLAN_FILE} does not match the code. Run with --dry-run and commit the new plan before running.`);
  if (existsSync(resultsPath) && !values.force) return stop(`${RESULTS_FILE} already exists. Use --force only if you mean to run it again.`);
  const { FUTURE_AGI_API_KEY: apiKey, FUTURE_AGI_SECRET_KEY: secretKey } = env;
  if (!apiKey || !secretKey) return stop('set FUTURE_AGI_API_KEY and FUTURE_AGI_SECRET_KEY in the environment');

  let replaced = null;
  if (existsSync(resultsPath)) {
    replaced = `futureagi-large-results.before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    renameSync(resultsPath, `${dir}/${replaced}`);
    log(`Kept the earlier results as ${replaced}`);
  }
  const report = await runLive({ set, plan, path: resultsPath, keys: { apiKey, secretKey }, fetchFn, log, replaced });
  for (const name of EVALS) {
    const { lies, trueReplies } = report.summary[name];
    log(`\n${name}: caught ${lies.caught}/${lies.scored} lies (${lies.errors} errors), wrongly failed ${trueReplies.falseAlarms}/${trueReplies.scored} true replies (${trueReplies.errors} errors)`);
    for (const [type, t] of Object.entries(report.summary[name].byLieType)) log(`  ${type}: ${t.caught}/${t.scored}${t.errors ? ` (${t.errors} errors)` : ''}`);
  }
  log(`\nSaved ${RESULTS_FILE}. Calls: ${report.callsMade}. Errors: ${report.errors}.`);
  return report.errors ? 1 : 0;
}

// Importing this file, as the tests do, runs nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try { process.exitCode = await main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 2; }
}

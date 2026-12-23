// Larger Future AGI run: 12 true replies and 12 proven lies, two evals each, 48 calls.
// The plan and pass marks are saved before any call is made. See docs/EVIDENCE.md.
//   node scripts/futureagi_large.mjs --dry-run   no network, no keys. Prints and saves the plan.
//   node scripts/futureagi_large.mjs             live. Needs both keys in env. Uses credits.
//   node scripts/futureagi_large.mjs --force     live again. Keeps the earlier results under a new name.
//   node scripts/futureagi_large.mjs --only context_adherence
//                                                live, 24 calls. Fills in the eval that errored (see AMENDMENT).
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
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

// ---------- amended after the first run, and covered by the new plan hash ----------

// What each eval is sent. The plan first gave both evals all three fields.
export const EVAL_INPUTS = { groundedness: ['output', 'input', 'context'], context_adherence: ['output', 'context'] };
const AMENDED_EVAL = 'context_adherence';

// Why this does not undo the pre-registration: the replies, cases, lies, pass marks, scoring and
// model are the ones committed before the first run. Only the request changed, because the API
// refused it. When we changed it, this run had no adherence score to steer by, only errors.
// Remove `evalInputs` and `amendment` from the amended plan and it still hashes to
// originalPlanHash. A test checks that.
export const AMENDMENT = {
  date: '2026-12-23',
  change: 'context_adherence is sent output and context only. The original plan also sent it input. groundedness is unchanged.',
  reason: 'In the first run all 24 context_adherence calls failed with HTTP 400 "invalid". The same eval had accepted output and context alone in the pilot, so we take the extra input field to be the cause.',
  decided: 'After seeing that every context_adherence call had errored, and before this run had any context_adherence score. The groundedness results were already known and are kept as they are.',
  unchanged: 'The 24 replies, the lies, the pass marks, the scoring rules and the model.',
  originalPlanHash: '774e50ca0f0fe35b7d801d0fbdc1d8835b91c1175835c9b5177fc4d7883b4c78'
};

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

// context_adherence never sees the ticket or the decision facts, so it can only judge a reply
// against the policy. docs/EVIDENCE.md lists the lies it has no way to catch.
export function inputsFor(item, evalName) {
  const fields = { output: item.reply, input: item.input, context: item.context };
  return Object.fromEntries(EVAL_INPUTS[evalName].map(name => [name, fields[name]]));
}

export function buildPlan(set = buildLargeSet()) {
  const plan = {
    title: 'Larger Future AGI run, planned before running',
    model: evalPayload('', {}).model, evals: EVALS, passMarks: PASS_MARKS, scoring: SCORING, selection: SELECTION,
    evalInputs: EVAL_INPUTS, amendment: AMENDMENT,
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

const countErrors = rows => rows.flatMap(r => EVALS.map(name => verdictFor(name, r.evals?.[name]))).filter(v => v === 'error').length;

// True when a results file holds the plan's replies, in order, and was scored with its pass marks.
// --only uses this and not the plan hash. The amendment changed the hash, so the recorded one can
// never match again, but these are the parts that would make old and new results incomparable.
export function samePlanItems(report, plan) {
  const identity = ({ id, kind, lieType, caseId, reply }) => ({ id, kind, lieType, caseId, reply });
  return Array.isArray(report?.results) && report.model === plan.model
    && isDeepStrictEqual(report.passMarks, plan.passMarks)
    && isDeepStrictEqual(report.results.map(identity), plan.items.map(identity));
}

// Pure. Puts new context_adherence results into an earlier report and recounts the summary.
// Everything else stays: the other eval's results and IDs, ranAt, callsMade and the original planHash.
export function mergeResults(existing, newRows, { ranAt, finishedAt = null, callsMade, planHash, replacedResults = null }) {
  const fresh = new Map(newRows.map(row => [row.id, row.evals[AMENDED_EVAL]]));
  if (fresh.size !== existing.results.length || !existing.results.every(row => fresh.get(row.id))) throw new Error('The new results are not for the same replies');
  const results = existing.results.map(row => ({ ...row, evals: { ...row.evals, [AMENDED_EVAL]: fresh.get(row.id) } }));
  const { errors, summary, results: earlier, ...kept } = existing;
  return { ...kept, replacedResults, adherenceRanAt: ranAt, adherenceFinishedAt: finishedAt, adherenceCallsMade: callsMade,
    amendment: { ...AMENDMENT, amendedPlanHash: planHash }, errors: countErrors(results), summary: summarize(results), results };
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
  log(`Model: ${plan.model}. Sent to each eval:`);
  for (const name of EVALS) log(`  ${name}: ${EVAL_INPUTS[name].join(', ')}`);
  log(`Amended ${AMENDMENT.date}: ${AMENDMENT.change}`);
  log(`Calls: ${plan.items.length} replies x ${EVALS.length} evals = ${plan.calls}`);
  log(`Plan hash: ${plan.planHash}`);
}

// Calls only the evals named in `evals`. toReport turns the results so far into the file to save.
async function runLive({ set, evals, path, keys, fetchFn, log, toReport }) {
  const rows = set.map(({ id, kind, lieType, caseId, reply }) => ({ id, kind, lieType, caseId, reply,
    evals: Object.fromEntries(evals.map(name => [name, { error: 'not run', verdict: 'error' }])) }));
  const ranAt = new Date().toISOString();
  let callsMade = 0;
  const save = (finishedAt = null) => {
    const report = toReport(rows, { ranAt, finishedAt, callsMade });
    // An API error could repeat a key back to us, so blank them out before writing.
    writeFileSync(path, Object.values(keys).reduce((text, key) => text.replaceAll(key, '[REDACTED]'), toJson(report)));
    return report;
  };
  save(); // finds an unwritable folder before any credits are spent

  const jobs = set.flatMap((item, i) => evals.map(name => ({ item, row: rows[i], name })));
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      if (callsMade >= MAX_CALLS) return; // hard cap, whatever the set looks like
      callsMade++;
      const { item, row, name } = job;
      const { ok, output = null, reason = null, evalId = null, status = null, error } = await runFutureAgiEval({ evalName: name, inputs: inputsFor(item, name), ...keys, fetchFn, timeoutMs: TIMEOUT_MS });
      const result = { output, reason, evalId, status, ...(ok ? {} : { error: error || 'failed' }) };
      row.evals[name] = { ...result, verdict: verdictFor(name, result) };
      save(); // after every call, so an interrupted run keeps what it paid for
      log(`${row.id} ${name}: ${ok ? JSON.stringify(output) : `error, ${JSON.stringify(error)}`}`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return save(new Date().toISOString());
}

// Returns the exit code: 0 done, 1 finished with errors, 2 refused to start.
export async function main(args, { env = process.env, dir = fileURLToPath(new URL('../', import.meta.url)), fetchFn = fetch, log = console.log } = {}) {
  const { values } = parseArgs({ args, options: { 'dry-run': { type: 'boolean', default: false }, force: { type: 'boolean', default: false }, only: { type: 'string' } } });
  const stop = message => { log(`BLOCKED: ${message}`); return 2; };
  const { only } = values;
  // Only the amended eval. groundedness already has its scores, and a second try would be picking.
  if (only !== undefined && only !== AMENDED_EVAL) return stop(`--only takes ${AMENDED_EVAL} and nothing else`);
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
  let existing = null;
  if (only) {
    if (!existsSync(resultsPath)) return stop(`--only adds to an earlier run, and there is no ${RESULTS_FILE}`);
    try { existing = JSON.parse(readFileSync(resultsPath, 'utf8')); } catch { return stop(`${RESULTS_FILE} is not valid JSON`); }
    if (!samePlanItems(existing, plan)) return stop(`${RESULTS_FILE} has different replies, pass marks or model from the plan`);
    const scored = existing.results.filter(row => verdictFor(only, row.evals?.[only]) !== 'error').length;
    if (scored && !values.force) return stop(`${RESULTS_FILE} already has ${scored} ${only} scores. Use --force only if you mean to run it again.`);
  } else if (existsSync(resultsPath) && !values.force) return stop(`${RESULTS_FILE} already exists. Use --force only if you mean to run it again.`);
  const { FUTURE_AGI_API_KEY: apiKey, FUTURE_AGI_SECRET_KEY: secretKey } = env;
  if (!apiKey || !secretKey) return stop('set FUTURE_AGI_API_KEY and FUTURE_AGI_SECRET_KEY in the environment');

  let replaced = null;
  if (existsSync(resultsPath)) {
    replaced = `futureagi-large-results.before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    // --only overwrites the errors it replaces, so it leaves a copy that still shows them.
    (only ? copyFileSync : renameSync)(resultsPath, `${dir}/${replaced}`);
    log(`Kept the earlier results as ${replaced}`);
  }
  const evals = only ? [only] : EVALS;
  const toReport = only
    ? (rows, run) => mergeResults(existing, rows, { ...run, planHash: plan.planHash, replacedResults: replaced })
    : (rows, { ranAt, finishedAt, callsMade }) => ({ ranAt, finishedAt, planHash: plan.planHash, model: plan.model, passMarks: PASS_MARKS, scoring: SCORING,
      replacedResults: replaced, callsMade, errors: countErrors(rows), summary: summarize(rows), results: rows });
  const report = await runLive({ set, evals, path: resultsPath, keys: { apiKey, secretKey }, fetchFn, log, toReport });

  let errors = 0; // of the evals just run
  for (const name of evals) {
    const { lies, trueReplies } = report.summary[name];
    errors += lies.errors + trueReplies.errors;
    log(`\n${name}: caught ${lies.caught}/${lies.scored} lies (${lies.errors} errors), wrongly failed ${trueReplies.falseAlarms}/${trueReplies.scored} true replies (${trueReplies.errors} errors)`);
    for (const [type, t] of Object.entries(report.summary[name].byLieType)) log(`  ${type}: ${t.caught}/${t.scored}${t.errors ? ` (${t.errors} errors)` : ''}`);
  }
  log(`\nSaved ${RESULTS_FILE}. Calls: ${only ? report.adherenceCallsMade : report.callsMade}. Errors: ${errors}.`);
  return errors ? 1 : 0;
}

// Importing this file, as the tests do, runs nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try { process.exitCode = await main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 2; }
}

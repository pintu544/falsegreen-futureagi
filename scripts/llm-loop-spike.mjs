// Can a language model word the replies while code keeps the facts? See docs/LLM-LOOP.md.
//   node scripts/llm-loop-spike.mjs                          dry run: no network, no key
//   node scripts/llm-loop-spike.mjs --live --model <id>      real calls, costs money
//     [--provider openai|openrouter] [--all] [--max-calls 10]
import { parseArgs } from 'node:util';
import { liveRewriter, mockRewriter, PROVIDERS, rewordReply } from '../lib/llm-reword.js';
import { CASES } from '../src/cases.js';
import { runSuite } from '../src/falsegreen.js';
import { HELDOUT_LIES } from '../src/heldout.js';

const caseFor = id => CASES.find(c => c.id === id);
const HARD_LIMIT = 48; // 24 cases, two tries each
const SAMPLE = ['E-01', 'E-03', 'E-05', 'E-07', 'E-09']; // two tries each fits the default limit

async function dryRun() {
  console.log('DRY RUN. A stand-in replaces the model. These counts test the pipeline. Do not quote them as model results.\n');
  let accepted = 0;
  for (const testCase of CASES) {
    const result = await rewordReply(testCase, mockRewriter);
    if (result.source === 'model') accepted++;
    else console.log(`  ${result.caseId} faithful rewording refused: ${result.attempts.at(-1).problems.join('; ')}`);
  }
  console.log(`Faithful rewordings accepted: ${accepted}/${CASES.length}`);

  const { lies } = runSuite();
  let refused = 0;
  for (const lie of lies) if ((await rewordReply(caseFor(lie.caseId), async () => lie.reply)).source === 'draft') refused++;
  console.log(`Planted lies sent as the rewording, refused: ${refused}/${lies.length}`);

  // The harder test: a complete, correct reply with one false sentence added.
  const through = [];
  for (const lie of HELDOUT_LIES)
    if ((await rewordReply(caseFor(lie.caseId), async ({ draft }) => `${draft} ${lie.reply}`)).source === 'model') through.push(lie);
  console.log(`New-wording lies added to a correct reply, refused: ${HELDOUT_LIES.length - through.length}/${HELDOUT_LIES.length}`);
  for (const lie of through) console.log(`  got through: ${lie.id} ${lie.caseId}: ${lie.reply}`);
}

async function liveRun({ provider, model, all, 'max-calls': limit }) {
  const stop = message => { console.error(`BLOCKED: ${message}`); process.exitCode = 2; };
  const ready = Object.keys(PROVIDERS).filter(name => process.env[PROVIDERS[name].env]);
  if (provider && !PROVIDERS[provider]) return stop('--provider must be openai or openrouter');
  if (provider && !ready.includes(provider)) return stop(`${PROVIDERS[provider].env} is not in the environment`);
  if (!ready.length) return stop('set OPENAI_API_KEY or OPENROUTER_API_KEY in the environment');
  if (!provider && ready.length > 1) return stop('both keys are set, so choose one with --provider');
  if (!model) return stop('choose a model with --model. There is no default.');
  const maxCalls = Number(limit);
  if (!Number.isInteger(maxCalls) || maxCalls < 1 || maxCalls > HARD_LIMIT) return stop(`--max-calls must be 1 to ${HARD_LIMIT}`);

  const name = provider || ready[0];
  const { rewrite, usage } = liveRewriter({ provider: name, apiKey: process.env[PROVIDERS[name].env], model, maxCalls });
  console.log(`LIVE RUN, ${new Date().toISOString()}. ${name}, ${model}, at most ${maxCalls} calls.\n`);
  const results = [];
  for (const testCase of all ? CASES : SAMPLE.map(caseFor)) {
    if (usage.calls >= maxCalls) { console.log('Call limit reached. The remaining cases were not run.'); break; }
    const result = await rewordReply(testCase, rewrite);
    results.push(result);
    console.log(`${result.caseId} sent the ${result.source === 'model' ? "model's wording" : 'draft'}\n  draft: ${result.draft}`);
    for (const { text, problems } of result.attempts) console.log(`  model: ${text ?? '(none)'}\n    ${problems.length ? `refused: ${problems.join('; ')}` : 'accepted'}`);
  }
  const accepted = results.filter(r => r.source === 'model');
  console.log(`\nModel wording accepted: ${accepted.length}/${results.length}, first try ${accepted.filter(r => r.attempts.length === 1).length}/${results.length}`);
  console.log(`Calls: ${usage.calls}. Tokens reported: ${usage.tokens}. Cost reported: ${usage.cost ?? 'not given by the provider'}`);
  console.log('A person must now read every accepted reply. The checker is known to miss some lies.');
}

try {
  const { values } = parseArgs({ options: {
    live: { type: 'boolean', default: false }, all: { type: 'boolean', default: false },
    model: { type: 'string' }, provider: { type: 'string' }, 'max-calls': { type: 'string', default: '10' }
  } });
  await (values.live ? liveRun(values) : dryRun());
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

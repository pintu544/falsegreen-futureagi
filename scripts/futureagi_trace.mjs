// One FalseGreen run as a single nested trace in Future AGI Observe. Needs keys in env.
let core;
try { core = await import('@traceai/fi-core'); }
catch { console.log('BLOCKED: @traceai/fi-core not installed (npm ci)'); process.exit(2); }
if (!process.env.FI_API_KEY && process.env.FUTURE_AGI_API_KEY) process.env.FI_API_KEY = process.env.FUTURE_AGI_API_KEY;
if (!process.env.FI_SECRET_KEY && process.env.FUTURE_AGI_SECRET_KEY) process.env.FI_SECRET_KEY = process.env.FUTURE_AGI_SECRET_KEY;
if (!process.env.FI_API_KEY || !process.env.FI_SECRET_KEY) { console.log('BLOCKED: Future AGI keys not in env'); process.exit(2); }
process.env.FI_TRACES_URL ||= 'https://api.futureagi.com';
const { ROOT_CONTEXT, trace } = await import('@opentelemetry/api');
const { proposeChecks, runSuite } = await import('../src/falsegreen.js');

const provider = core.register({ projectName: 'falsegreen', projectType: core.ProjectType.OBSERVE, transport: core.Transport.HTTP, batch: true, verbose: false });
const tracer = provider.getTracer('falsegreen');
const root = tracer.startSpan('falsegreen-run', { attributes: { 'gen_ai.span.kind': 'CHAIN' } }, ROOT_CONTEXT);
// Pass the parent by hand. Without it every step became its own separate trace.
const parent = trace.setSpan(ROOT_CONTEXT, root);
const step = (name, kind, run, describe) => {
  const span = tracer.startSpan(name, { attributes: { 'gen_ai.span.kind': kind } }, parent);
  try {
    const result = run();
    span.setAttributes(Object.fromEntries(Object.entries(describe(result)).map(([k, v]) => [`falsegreen.${k}`, v])));
    return result;
  } finally { span.end(); }
};

const before = step('plant-and-prove-lies', 'TOOL', () => runSuite(), s => ({ lies: s.lies.length, discarded: s.discarded.length, learn: s.learn.length, holdout: s.holdout.length }));
step('run-original-checks', 'EVALUATOR', () => before.original.planted, r => ({ caught: r.caught, lies: r.lies, false_alarms: r.falseAlarms }));
const rules = step('propose-rules', 'TOOL', () => proposeChecks(before), r => ({ rules: r.map(x => x.id) }));
// Nobody clicks approve in this script, and the trace says so.
step('approval-gate', 'GUARDRAIL', () => rules.map(r => r.id), ids => ({ approved: ids, approved_by: 'script, no human in this run' }));
const after = step('score-with-rules', 'EVALUATOR', () => runSuite({ approvedRules: rules.map(r => r.id) }), s => ({
  holdout_caught: s.combined.planted.caught, holdout_lies: s.combined.planted.lies, holdout_false_alarms: s.combined.planted.falseAlarms,
  new_wording_caught: s.combined.unseen.caught, new_wording_lies: s.combined.unseen.lies, new_wording_false_alarms: s.combined.unseen.falseAlarms
}));
root.end();
await provider.shutdown();
console.log(`Trace ${root.spanContext().traceId}: held back ${after.combined.planted.caught}/${after.combined.planted.lies}, new wording ${after.combined.unseen.caught}/${after.combined.unseen.lies}`);

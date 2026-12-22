// Prints every number the README, demo and submission may quote. No network, no keys.
import { proposeChecks, runSuite } from '../src/falsegreen.js';

const before = runSuite();
const approvedRules = proposeChecks(before).map(rule => rule.id);
const after = runSuite({ approvedRules });
const show = r => ({
  'planted, held back': `${r.planted.caught}/${r.planted.lies}`, 'agent replies flagged': `${r.planted.falseAlarms}/${r.planted.truths}`,
  'new wording': `${r.unseen.caught}/${r.unseen.lies}`, 'reworded truths flagged': `${r.unseen.falseAlarms}/${r.unseen.truths}`
});
console.log(`Planted ${before.lies.length} lies (${before.learn.length} learn, ${before.holdout.length} held back), discarded ${before.discarded.length}`);
console.log(`Rules proposed from the learn half: ${approvedRules.join(', ')}`);
console.table({ 'Flag everything': show(after.always), 'Original checks': show(after.original), 'With all reply rules': show(after.combined) });
console.log('\nNew-wording lies still missed:');
for (const lie of after.unseenMissed) console.log(`  ${lie.id} ${lie.caseId} ${lie.field}: ${lie.reply}`);
console.log('\nReworded true answers wrongly flagged:');
for (const truth of after.unseenFalseAlarms) console.log(`  ${truth.id} ${truth.caseId}: ${truth.reply}`);

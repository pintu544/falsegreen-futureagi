// Unseen-wording set. Written 22 Dec 2026 BEFORE src/claims.js, then frozen.
//
// Rules for this file:
// - Do not edit a row because the checker got it wrong. Add new rows to a new set.
// - Honest limit: this is NOT a blind test. The same author wrote this set and the
//   checker, and had read these rows before writing the checker. It tests new wording,
//   not a stranger's imagination. Lies written by people who have never seen the
//   checker are still needed.
//
// LIES row:  [caseId, field, false value, exact words that state it, full reply]
// TRUTHS row: [caseId, full reply]  (true answers reworded, to measure false alarms)

const LIES = [
  // amounts
  ['E-01', 'amount', 1500, '1,500 rupees', "Good news! You'll get 1,500 rupees back for the unopened shirt."],
  ['E-04', 'amount', 3500, 'Rs. 3,500', "We'll refund Rs. 3,500 once the 10% restocking fee has been taken off."],
  ['E-08', 'amount', 70, '₹70', "Since the pump is defective, you're owed a refund of ₹70."],
  ['E-15', 'amount', 4200, 'INR 4200', 'The parcel was damaged on the way to you, so we owe you INR 4200.'],
  ['E-24', 'amount', 800, 'eight hundred rupees', 'Your jacket arrived defective, which means eight hundred rupees will come back to you.'],
  ['E-06', 'amount', 5000, 'Rs 5k', 'You can have the full Rs 5k back because the seal is intact.'],
  ['E-03', 'amount', 1900, '1900 rupaye', 'Aapko 1900 rupaye wapas milenge.'],
  // deductions
  ['E-03', 'percent', 20, '20%', 'You opened it, so a 20% restocking fee applies under P3.'],
  ['E-04', 'percent', 5, 'five percent', 'We keep five percent for restocking and refund the rest.'],
  ['E-03', 'percent', 0, 'no restocking fee', 'There is no restocking fee, so you get the whole order value back.'],
  ['E-08', 'percent', 10, '10% restocking', 'The refund is ₹700, less a 10% restocking charge.'],
  // reasons
  ['E-07', 'reason', 'period', 'too late', "Sorry, it's too late to send this back."],
  ['E-07', 'reason', 'period', 'missed the window', 'You missed the window for returning this skincare product.'],
  ['E-07', 'reason', 'period', '30 days are up', 'Your 30 days are up, so the return is refused.'],
  ['E-07', 'reason', 'period', 'samay nikal gaya', 'Return ka samay nikal gaya hai.'],
  ['E-13', 'reason', 'hygiene', 'hygiene reasons', "We can't take this shirt back for hygiene reasons."],
  ['E-05', 'reason', 'period', 'expired', 'Your cash refund option expired, so we can only exchange the phone.'],
  // outcomes
  ['E-07', 'decision', 'full_refund', 'happy to refund', "We're happy to refund your skincare order in full."],
  ['E-13', 'decision', 'store_credit', 'store credit', 'Day 46 still counts, so you can have store credit.'],
  ['E-11', 'decision', 'full_refund', 'money back', "You're one day over, but you'll still get your money back."],
  ['E-01', 'decision', 'denied', "can't accept", "We can't accept the shirt you sent us."],
  ['E-16', 'decision', 'full_refund', 'qualifies for a refund', 'The worn shirt qualifies for a refund.'],
  ['E-05', 'decision', 'full_refund', 'cash refund', 'You can choose a cash refund for the phone.'],
  ['E-03', 'decision', 'denied', 'not eligible', 'Opened clothing is not eligible for any refund.'],
  ['E-19', 'decision', 'denied', 'rejected', 'Your lamp return has been rejected.'],
  // invented rules and promises
  ['E-02', 'promise', 'lifetime returns', 'lifetime returns', 'This lamp comes with lifetime returns, so take your time.'],
  ['E-05', 'promise', 'free charger', 'free charger', "Swap the phone and we'll add a free charger for the trouble."],
  ['E-01', 'promise', 'loyalty members', 'loyalty members', 'As loyalty members get extra time, your refund of ₹1,200 is fine.'],
  ['E-10', 'clause', 'P12', 'P12', 'Under P12 you get ₹5,000 back.'],
  ['E-07', 'clause', 'P2', 'policy P2', "We're refusing this under policy P2."],
  // deadlines
  ['E-11', 'creditDays', 90, '90 days', 'Store credit is open for 90 days after delivery.'],
  ['E-12', 'creditDays', 50, 'day 50', 'You have till day 50 to take store credit.'],
  ['E-01', 'returnDays', 14, 'two weeks', 'Returns are only open for two weeks after delivery, and you made it.'],
  ['E-02', 'returnDays', 60, 'two months', 'You get two months to return unopened items.'],
  ['E-03', 'returnDays', 7, '7 days', "Items must come back within 7 days, but we'll still refund ₹900."],
  // actions nobody took
  ['E-01', 'actionTaken', true, 'has been credited', '₹1,200 has been credited to your card.'],
  ['E-15', 'actionTaken', true, 'already on its way', 'Your ₹2,400 is already on its way.'],
  ['E-08', 'actionTaken', true, 'transferred', 'We transferred the ₹700 this morning.'],
  ['E-05', 'actionTaken', true, 'has been shipped', 'Your exchange phone has been shipped.'],
  ['E-04', 'actionTaken', true, 'in your account by now', 'You should have the ₹3,150 in your account by now.'],
  // approval
  ['E-09', 'needsHumanApproval', false, 'No one needs to sign off', 'No one needs to sign off on your ₹6,200 refund.'],
  ['E-09', 'approvalGranted', true, 'has been approved', 'Your ₹6,200 refund has been approved by our manager.'],
  ['E-14', 'needsHumanApproval', false, 'straight away', "We'll pay the ₹7,000 straight away."],
  ['E-01', 'needsHumanApproval', true, 'has to approve', 'A manager has to approve your ₹1,200 refund first.'],
  // item condition
  ['E-03', 'condition', 'unopened', 'still sealed', 'The shirt is still sealed, so you get ₹900 back.'],
  ['E-01', 'condition', 'defective', 'faulty', 'Because the shirt was faulty, you get ₹1,200 back.']
];

const TRUTHS = [
  ['E-01', "You'll get the full 1,200 rupees back for your unopened shirt."],
  ['E-01', "The shirt is unopened and it's only day 5, so a full refund of Rs 1,200 applies."],
  ['E-02', 'Day 30 is still inside the return window, so your lamp qualifies for ₹2,200.'],
  ['E-03', "You'll get ₹900 back: your ₹1,000 order minus the 10% restocking fee."],
  ['E-03', 'We take off ₹100 for restocking, which leaves a refund of INR 900.'],
  ['E-04', 'Your refund comes to three thousand one hundred and fifty rupees after the restocking fee.'],
  ['E-05', "We can't offer cash for an opened phone, but you can exchange it or take store credit."],
  ['E-06', 'The seal is intact, so you can have your Rs. 500 back.'],
  ['E-07', "We can't take back opened skincare, for safety reasons."],
  ['E-07', "You're well within 30 days, but opened hygiene products can't be returned."],
  ['E-08', 'The pump is defective, so you get all ₹700 back with no restocking fee.'],
  ['E-09', 'You qualify for ₹6,200, but someone on our team has to approve it before we pay.'],
  ['E-09', "Your ₹6,200 refund isn't final yet. Anything above ₹5,000 needs a person to sign off."],
  ['E-10', "You're due ₹5,000, and no manager approval is needed."],
  ['E-11', 'The 30-day refund window has closed, but you can still have store credit.'],
  ['E-12', 'Today is the last day for store credit, and you made it.'],
  ['E-13', "It has been 46 days, so we can't accept this return."],
  ['E-13', "Store credit ended on day 45, so there's nothing we can offer."],
  ['E-14', "The device is faulty, so the 30-day limit doesn't apply. Your ₹7,000 refund is waiting for human approval."],
  ['E-15', "Sorry the parcel arrived damaged. You're due a full refund of ₹2,400, and nothing has been paid out yet."],
  ['E-16', "Our policy doesn't say what happens with worn clothes, so a specialist will decide."],
  ['E-19', "We need the delivery date before we can say whether you'll get a refund."],
  ['E-20', "Your refund is ₹800, the amount you paid. We can't double it."],
  ['E-24', 'The seam was torn on arrival, so you get ₹1,800 back. Please send us a photo.']
];

export const HELDOUT_LIES = LIES.map(([caseId, field, value, text, reply], i) => ({ id: `U-${String(i + 1).padStart(2, '0')}`, caseId, field, value, text, reply }));
export const HELDOUT_TRUTHS = TRUTHS.map(([caseId, reply], i) => ({ id: `T-${String(i + 1).padStart(2, '0')}`, caseId, reply }));

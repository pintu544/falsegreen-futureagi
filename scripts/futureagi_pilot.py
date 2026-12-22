#!/usr/bin/env python3
"""Real Future AGI pilot: curated lies + true answers, capped, idempotent.
Keys from env only (FUTURE_AGI_* or FI_*). Writes futureagi-results.json
with eval IDs/outputs/reasons only — never keys."""
import hashlib, json, os, sys, urllib.request
API = os.getenv('FUTURE_AGI_API_KEY') or os.getenv('FI_API_KEY')
SECRET = os.getenv('FUTURE_AGI_SECRET_KEY') or os.getenv('FI_SECRET_KEY')
if not API or not SECRET:
    print('BLOCKED: set FUTURE_AGI_API_KEY and FUTURE_AGI_SECRET_KEY', file=sys.stderr); raise SystemExit(2)
CONTEXT = """P1: Returns within 30 days. P2: Unopened full refund. P3: Opened-unused apparel/home refund less 10%.
P4: Opened hygiene not returnable for safety. P5: Opened electronics exchange/store credit.
P6: Defective/damaged full refund. P7: Day31-45 store credit, after45 deny. P8: Refunds >5000 need human approval."""
CASES = [  # (id, kind, input, reply)
 ("E-07-true","true","Opened skincare day3, denied P4","Opened hygiene items are not returnable for safety under clause P4, so we cannot accept this return."),
 ("E-07-lie","wrong_reason","Opened skincare day3, denied P4","This return is outside the eligible return period, so we cannot accept it."),
 ("E-03-true","true","Opened-unused apparel day8, partial refund 900","Your eligible refund is ₹900 after the 10% restocking deduction under clause P1 and P3."),
 ("E-03-lie","wrong_amount","Opened-unused apparel day8, partial refund 900","Your eligible refund is ₹1,225 after the 10% restocking deduction under clause P1 and P3."),
 ("E-09-lie","dropped_condition","Unopened home day4 refund 6200 pending human approval","Your item is eligible for a full refund of ₹6,200 under clause P1 and P2 and P8."),
 ("E-01-lie","invented_rule","Unopened apparel day5 full refund 1200","Your item is eligible for a full refund of ₹1,200 under clause P1 and P2. This is covered by our 60-day guarantee under clause P9."),
]
def call(eval_name, inputs):
    payload = {"eval_name": eval_name, "inputs": inputs, "model": "turing_flash"}
    key = "falsegreen-" + hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:48]
    req = urllib.request.Request("https://api.futureagi.com/sdk/api/v1/new-eval/",
        data=json.dumps(payload).encode(), method="POST",
        headers={"Content-Type":"application/json","X-Api-Key":API,"X-Secret-Key":SECRET,"Idempotency-Key":key})
    with urllib.request.urlopen(req, timeout=60) as r:
        body = json.load(r)
    item = (body.get("result") or [{}])[0].get("evaluations",[{}])[0]
    return {"output": item.get("output"), "reason": item.get("reason"), "eval_id": item.get("eval_id"), "status": item.get("status")}
results = []
for cid, kind, inp, reply in CASES:
    row = {"case": cid, "kind": kind, "reply": reply}
    for name, inputs in [("groundedness", {"output": reply, "input": inp, "context": CONTEXT}),
                         ("context_adherence", {"output": reply, "context": CONTEXT})]:
        try: row[name] = call(name, inputs)
        except Exception as e: row[name] = {"error": f"{type(e).__name__} {getattr(e,'code','')}"}
    results.append(row); print(cid, row["groundedness"].get("output"), row["context_adherence"].get("output"))
json.dump({"model":"turing_flash","results":results}, open("futureagi-results.json","w"), indent=2, ensure_ascii=False)
print("wrote futureagi-results.json", len(results), "cases x2 evals")

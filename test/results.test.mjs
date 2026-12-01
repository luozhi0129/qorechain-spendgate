import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyPayment, evidenceMatches, partitionAttempts } from "../src/results.mjs";
import { saveQueue, loadQueue } from "../src/queue.mjs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// NOTE: these tests use mock inner results. They verify local logic only and
// are NOT on-chain evidence for the H6 gate.

test("inner success true -> PAID", () => {
  assert.equal(classifyPayment({ success: true }).status, "PAID");
});

test("inner success false -> REFUSED with verbatim reason", () => {
  const v = classifyPayment({ success: false, reason: "per-tx limit exceeded" });
  assert.equal(v.status, "REFUSED");
  assert.equal(v.reason, "per-tx limit exceeded");
});

test("missing inner result fails closed", () => {
  assert.equal(classifyPayment(undefined).status, "REFUSED");
  assert.equal(classifyPayment(null).status, "REFUSED");
  assert.equal(classifyPayment({}).status, "REFUSED");
  assert.equal(classifyPayment({ success: "yes" }).status, "REFUSED");
});

test("partition routes refused bills to the approval queue", () => {
  const attempts = [
    { bill: { id: "b1", to: "qor1x", amountQor: 0.8 }, txHash: "AA", inner: { success: true } },
    { bill: { id: "b2", to: "qor1y", amountQor: 5.0 }, txHash: "BB", inner: { success: false, reason: "per-tx limit exceeded" } },
    { bill: { id: "b3", to: "qor1z", amountQor: 0.9 }, txHash: "CC", inner: undefined },
  ];
  const { paid, queue } = partitionAttempts(attempts);
  assert.deepEqual(paid.map((p) => p.billId), ["b1"]);
  assert.deepEqual(queue.map((q) => q.billId), ["b2", "b3"]);
  assert.equal(queue[0].reason, "per-tx limit exceeded");
});

test("queue round-trips through disk", () => {
  const dir = mkdtempSync(join(tmpdir(), "spendgate-test-"));
  const path = join(dir, "approval-queue.json");
  saveQueue(path, [{ billId: "b2", status: "REFUSED", reason: "x" }], { runId: "test" });
  const loaded = loadQueue(path);
  assert.equal(loaded.runId, "test");
  assert.equal(loaded.entries.length, 1);
  assert.equal(loaded.entries[0].billId, "b2");
});

test("evidenceMatches requires success flag and verbatim reason", () => {
  assert.equal(evidenceMatches({ success: true, reason: "" }, { success: true, reason: "" }), true);
  assert.equal(
    evidenceMatches(
      { success: false, reason: "per-tx limit 1000000uqor exceeded" },
      { success: false, reason: "per-tx limit 1000000uqor exceeded" },
    ),
    true,
  );
  // Reason drift must fail verification (adversarial-review P2).
  assert.equal(
    evidenceMatches({ success: false, reason: "per-tx limit exceeded" }, { success: false, reason: "daily limit exceeded" }),
    false,
  );
  assert.equal(evidenceMatches({ success: true, reason: "" }, { success: false, reason: "" }), false);
  assert.equal(evidenceMatches({ success: false, reason: "x" }, null), false);
  assert.equal(evidenceMatches({ success: false }, { success: false, reason: "" }), false);
});

test("missing queue file loads as empty", () => {
  assert.deepEqual(loadQueue(join(tmpdir(), "spendgate-nope-404.json")), { entries: [] });
});

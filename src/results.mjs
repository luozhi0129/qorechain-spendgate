// SpendGate channel-A result handling (original code, written for this project).
//
// Design invariant: the agent performs NO limit or allowlist checks of its
// own. Limits live on-chain (SpendingRule) and in the vault contract. This
// module only classifies outcomes AFTER the chain has decided, using the
// inner authenticator execution result — never the outer tx code alone,
// because a refused payment still lands in a block with outer code 0.
//
// Fail-closed rule: a payment is PAID only when the inner execution reports
// success === true. Missing, malformed, or ambiguous inner results are
// REFUSED (queued for approval / investigation), never PAID.

export function classifyPayment(inner) {
  if (!inner || typeof inner !== "object") {
    return { status: "REFUSED", reason: "inner result missing; failing closed" };
  }
  if (inner.success === true) {
    return { status: "PAID", reason: inner.reason ?? "inner execution succeeded" };
  }
  if (inner.success === false) {
    return {
      status: "REFUSED",
      reason: typeof inner.reason === "string" && inner.reason.length > 0
        ? inner.reason
        : "inner execution failed (no reason supplied)",
    };
  }
  return { status: "REFUSED", reason: "inner success flag not a boolean; failing closed" };
}

// Compare a recorded inner result (demo-evidence.json) with the inner
// result re-read from chain. A match requires the success flag AND the
// refusal reason verbatim: a drifted reason must fail verification, not
// pass silently (pre-freeze fix for adversarial-review P2). Fail-closed:
// a missing chain result or a non-string recorded reason never matches.
export function evidenceMatches(recordedInner, chainInner) {
  if (!recordedInner || typeof recordedInner !== "object") return false;
  if (!chainInner || typeof chainInner !== "object") return false;
  if (typeof recordedInner.success !== "boolean") return false;
  if (chainInner.success !== recordedInner.success) return false;
  const recordedReason = typeof recordedInner.reason === "string" ? recordedInner.reason : null;
  const chainReason = typeof chainInner.reason === "string" ? chainInner.reason : "";
  return recordedReason !== null && recordedReason === chainReason;
}

// Partition attempted bills into paid and approval-queue entries.
// attempts: [{ bill: {id, to, amountQor, memo?}, txHash?, inner }]
// Returns { paid: [...], queue: [...] } where queue entries carry the
// refusal reason verbatim for the Owner approval step.
export function partitionAttempts(attempts) {
  if (!Array.isArray(attempts)) throw new TypeError("attempts must be an array");
  const paid = [];
  const queue = [];
  for (const a of attempts) {
    if (!a || !a.bill || typeof a.bill.id !== "string") {
      throw new TypeError("each attempt needs bill.id");
    }
    const verdict = classifyPayment(a.inner);
    const record = {
      billId: a.bill.id,
      to: a.bill.to ?? null,
      amountQor: a.bill.amountQor ?? null,
      memo: a.bill.memo ?? null,
      txHash: a.txHash ?? null,
      status: verdict.status,
      reason: verdict.reason,
    };
    if (verdict.status === "PAID") paid.push(record);
    else queue.push(record);
  }
  return { paid, queue };
}

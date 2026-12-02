# Video script / storyboard (≤ 3 minutes, local draft)

Claims discipline: the video states only what the evidence supports —
per-tx/daily limits and revocation as demonstrated on-chain refusals; the
uqor-only denom and send-only permission are named as configured rule
parameters, not as tested refusals. No payee-allowlist claim, no prize
amounts. The demo agent key is already
revoked on-chain; the recording shows the recorded evidence and a live
read-only `verify` run (or a fresh demo run if re-recorded with a new key).

| Time | Visual | Narration / on-screen text |
|---|---|---|
| 0:00–0:20 | Title card (cover art) | "Give a bot your private key and its spending limit lives in bot code. SpendGate puts the limit in the chain account instead." |
| 0:20–0:45 | Terminal: `node src/live.mjs status`; README limits line highlighted | Owner links an agent key with an on-chain SpendingRule: 1 QOR per transaction, 3 QOR per day, `uqor` only, send-only. |
| 0:45–1:30 | Evidence table from README / `demo-evidence.json` | Five bills attempted. 0.8, 0.5 and 1.0 QOR paid. The 5.0 QOR bill refused by the chain (per-tx limit). The 0.9 QOR bill refused after 2.3 QOR spent (daily limit). The agent deliberately checks nothing itself — the chain decides. |
| 1:30–1:40 | Terminal: `cat approval-queue.json` | Refused bills land in the Owner approval queue with the chain's reason verbatim, for human review. |
| 1:40–2:05 | Revoke tx + post-revoke refusal line | Kill switch: the Owner revokes the agent key; the next payment is refused — "linked key is unbound or revoked". |
| 2:05–2:45 | Terminal: `node src/live.mjs verify` running live | Anyone can re-check: verify re-reads every transaction from the testnet and compares the inner result and refusal reason. `allMatch: true`. Note the trap it avoids: refused payments still show outer tx code 0. |
| 2:45–3:00 | End card: repo URL + commands | "SpendGate — limits enforced by the chain, not by the bot." Repo URL, `npm test`, `node src/live.mjs verify`. |

Recording notes: keep the terminal font large; show tx hashes long enough
to copy; no wallet secrets on screen (`verify` needs no keys; `status`
reads the local secrets file only to derive addresses and sends nothing —
never display the file itself).

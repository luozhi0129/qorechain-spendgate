# SpendGate — QoreChain Advanced A (work in progress)

A fixed-bill approval agent for the QoreChain testnet (`qorechain-diana`):
small bills are paid by an agent key under on-chain spending limits enforced
by the chain itself; over-limit bills are refused by the chain and routed to
an Owner approval queue. The agent code performs no limit checks of its own —
limits live in the on-chain `SpendingRule`, and payment outcomes are read
from the inner authenticator execution result (a refused payment still lands
with outer tx code 0, so outer code alone is never trusted).

## Status

Sprint kickoff 2026-12-01. H0 checks passed (abstractaccount module enabled,
Owner funded). Channel A was implemented by the original SDK-direct route
(no workshop repository code) and the H6 evidence set was collected on the
testnet on 2026-12-01: payment success, per-tx refusal, daily-limit refusal,
and post-revoke refusal. See `demo-evidence.json` for tx hashes, heights,
inner results, and payee balance deltas; `node src/live.mjs verify` re-reads
each tx from chain and compares the inner result. The ApprovalVault channel
and submission packaging are not done yet — see `PROGRESS.md`.

## Run local tests

```bash
npm install --ignore-scripts
npm test
```

## Live testnet commands

Secrets are read from local 0600 files outside the repository
(Owner mnemonic file; relayer/agent secrets under
`~/.config/qorechain-spendgate/`). The runner refuses to sign if the Owner
mnemonic does not derive the registered testnet address.

```bash
node src/live.mjs status   # read-only chain state
node src/live.mjs verify   # re-check demo-evidence.json against chain
```

## Safety

Testnet only. No mainnet, no real funds. Keys live in 0600 local files outside
this repository and are never committed.

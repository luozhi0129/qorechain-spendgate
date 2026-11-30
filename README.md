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
Owner funded). Live channel-A evidence (paid / per-tx refusal / daily refusal /
post-revoke refusal) is **not yet collected** — see `PROGRESS.md` for the H6
evidence table and known limitations. Local unit tests use mock inner results
and are not on-chain evidence.

## Run local tests

```bash
node --test test/results.test.mjs
```

## Safety

Testnet only. No mainnet, no real funds. Keys live in 0600 local files outside
this repository and are never committed.

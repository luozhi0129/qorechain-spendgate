# SpendGate — chain-enforced spending limits for a bill-paying agent

SpendGate is a fixed-bill payment agent for the QoreChain testnet
(`qorechain-diana`). The Owner links an agent key to their account with an
on-chain `SpendingRule` (per-transaction limit, daily limit, allowed denom,
expiry). The agent then attempts to pay each bill in `bills.json`. **The
agent deliberately contains no limit checks of its own** — enforcement is
left entirely to the chain's `SpendingRule`, which is the point of the
demonstration: every bill is attempted, and the chain decides (the attempt
path is `pay()` in `src/live.mjs` — it builds and broadcasts the payment
without any limit pre-check). Bills the chain refuses are recorded, with
the chain's refusal reason verbatim, in an Owner approval queue
(`approval-queue.json`) for human review. The Owner can revoke the agent
key at any time; after revocation the chain refuses further payments.

Scope of this submission (stated plainly): the guarantees demonstrated by
on-chain refusals in this demo are the per-transaction limit, the daily
limit, and revocation. The `uqor`-only denom restriction, the send-only
permission, and rule expiry are configured `SpendingRule` parameters; this
demo does not include a wrong-denom, non-send, or post-expiry refusal test,
and does not claim those as empirically demonstrated. This submission does
**not** claim a payee
allowlist: QoreChain `SpendingRule` cannot express one, and the vault
contract designed for that layer is not part of this entry. In the demo the
agent pays one fixed payee address from its own configuration; that is a
configuration choice, not a chain guarantee.

## How outcomes are read

A spending-limit refusal still lands in a block with outer tx code 0 (the
post-revocation refusal instead fails at the outer layer, tx code 10), so
the outer code is never trusted alone. Every outcome is read from the inner
authenticator execution result (`decodeAuthenticatorExecutions`), and the
classifier (client-side, in `src/results.mjs`) fails closed: a payment
counts as PAID only when the inner
result reports `success === true`; anything missing or malformed is
REFUSED and queued.

## Evidence (live testnet, 2026-12-01)

Limits in the demo: per-tx 1 QOR (1,000,000 uqor), daily 3 QOR
(3,000,000 uqor), denom `uqor` only, permission `send` only. `bills.json`
contains exactly five bills, and the table below is exhaustive: all five
outcomes, plus the post-revocation probe. The bills form paired boundary
tests — 0.8 QOR paid against the 5.0 QOR per-tx refusal, and 2.3 QOR
cumulative paid against the 0.9 QOR daily refusal — so each refusal sits
next to a success under the same rule.

| Case | Result | Tx |
|---|---|---|
| 0.8 QOR bill | PAID (inner success, payee +800,000 uqor) | `4CE1A56A22D64363766E55BEEE86AA95CEFAD2DFAA8699E47C90DD1C32C710D6` |
| 5.0 QOR bill | REFUSED by chain: per-tx limit exceeded | `AA7C441A9F5A4622F7E124792E1408FB7436C6B2DD5FB910DF1F1954F7C73A93` |
| 0.5 + 1.0 QOR bills | PAID | `C2C05CD0723092D76276D051993AA3D397AF4F302EC50030EA2A0D236EF92F61`, `6238CDA144E9E8FBEF2D737F4BA5CE4C824CCCF72980A9A5D1A449BB05854A76` |
| 0.9 QOR bill after 2.3 QOR spent | REFUSED by chain: daily limit exceeded | `1FC61CCE3D8B72187C7269AA98AA8E5AE05A6F5B79475AD249CAA7BCE4B641A2` |
| Payment after Owner revocation | REFUSED: linked key is unbound or revoked | `58ED1B3FE33C76B2285E18D30E2C518DB9E592235883F6511ADB0F54EC21773E` |

Full records (heights, nonces, inner results, payee deltas) are in
`demo-evidence.json`; the raw REST response for every transaction above
(including the revoke) is bundled in `evidence-raw.json`, captured
2026-12-02, so the inner results stay inspectable even if the testnet
endpoint is later reset or retired. The committed `approval-queue.json`
is the demo run's queue snapshot (the three refusals); re-running the demo
regenerates it. Submission testnet address (Owner account):
`qor1ee0qtcm648zqxj56klpshpmhjkxquxjg757sh6`. Other testnet addresses:
Owner
`qor1ee0qtcm648zqxj56klpshpmhjkxquxjg757sh6`, relayer (gas)
`qor1f97wzhktuv9evlqzrfvqp52camypgy3cprz3a2`, payee
`qor1wyfc2m2alpgxmjetpfk3fm5w2v6ruzyq5vch0s`. The agent key used in the
demo has been revoked on-chain as part of the demonstration.

## Reproduce the checks

Requires Node ≥ 22 and network access to the QoreChain testnet endpoints.

```bash
npm ci --ignore-scripts     # lockfile-pinned (@qorechain/sdk 0.14.0)
npm test                    # local logic tests (mock inner results)
node src/live.mjs verify    # read-only: re-reads every evidence tx from
                            # chain and compares inner success AND the
                            # refusal reason verbatim; expect allMatch: true
node src/live.mjs status    # read-only chain state summary
```

For judges, `verify` is the zero-config check: it sends no transactions
and needs no keys. `status` also sends
no transactions, but it reads the operator's local secrets file to derive
the demo addresses, so run `init` first on a fresh machine. The
`init`/`setup`/`run` commands reproduce the demo end-to-end on the testnet
and require the operator's own local key files (see Safety).

## Design notes

- Three roles: Owner (funds and rules), agent key (ed25519, holds no
  funds, `send` permission only), relayer/gas account (pays fees, never
  holds Owner funds).
- The agent fetches the authenticator nonce from chain before every
  payment; signatures are nonce-bound, so a captured signature cannot be
  replayed.
- Refused bills keep the chain's reason text verbatim in the approval
  queue, so the Owner reviews exactly what the chain said.
- Implementation is original code written for this project on the
  published `@qorechain/sdk` (0.14.0) authenticator helpers; no workshop
  repository code is included.

## Safety

Testnet only — no mainnet endpoints, no real funds. Secrets live in local
0600 files outside this repository and are never committed. The runner
refuses to sign if the Owner mnemonic does not derive the registered
testnet address. See `AI_USAGE.md` for how AI assistance was used, and
`PROGRESS.md` for the build log and known limitations.

## License

MIT — see `LICENSE`.

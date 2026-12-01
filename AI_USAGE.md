# AI usage disclosure

This project was built with AI assistance, disclosed here for the
AI-native entry option.

- **What the AI did:** drafted and wrote the project code
  (`src/live.mjs`, `src/results.mjs`, `src/queue.mjs`, tests), the design
  document, and the submission materials, working from the published
  QoreChain documentation and the `@qorechain/sdk` 0.14.0 package. The
  implementation is an original SDK-direct route; no QoreChain workshop
  repository code was copied or executed.
- **What the human did:** chose the project direction and the
  original-implementation route, set the safety constraints (testnet
  only, keys outside the repository, no spending), reviewed progress at
  checkpoints, and makes the final submission decision.
- **Verification:** on-chain claims in the README are backed by
  `demo-evidence.json` and can be re-checked read-only with
  `node src/live.mjs verify`. Local unit tests use mock inner results and
  are not presented as chain evidence.
- **Known limitation, stated in the README:** this entry demonstrates
  chain-enforced limits and revocation; it does not claim a payee
  allowlist.

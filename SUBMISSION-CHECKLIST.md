# Submission checklist (local draft, 2026-12-01)

Deadline: 2026-12-02 23:59 UTC (2026-12-03 07:59 Asia/Singapore).
Required by the official rules as re-checked 2026-12-01 02:02 +08: public
GitHub repository, README, cover image, video ≤ 3 minutes, testnet
address, MIT/Apache-2.0 license. Re-check the official rules page once
more before submitting.

## Ready locally

- [x] Channel A implementation (original SDK-direct route)
- [x] H6 evidence set in `demo-evidence.json`; `verify` re-reads chain
      and compares inner success and refusal reasons verbatim
- [x] README finalized to the degraded scope (chain limits + revocation;
      no payee-allowlist claim)
- [x] `AI_USAGE.md` for the AI-native option
- [x] `LICENSE` (MIT)
- [x] Video script/storyboard: `VIDEO-SCRIPT.md`
- [x] Cover draft: `cover.svg` (local draft; finalize dimensions/format
      against the submission form)

## Still to do in the realtime round (not done by this local prep)

- [ ] Cross-review routes: Gemini web + AWS Quick Smart (currently
      local single-route only)
- [ ] Owner reviews the submission package once
- [ ] Create the public GitHub repository and push
- [ ] Record and upload the ≤3-minute video (script in `VIDEO-SCRIPT.md`;
      the demo agent key is revoked on-chain, so either show the recorded
      evidence + live `verify`, or re-run the demo with a fresh agent key)
- [ ] Re-check official rules/prizes page immediately before submitting
- [ ] Submit the form; capture the confirmation as evidence

# Cross-review evidence — QoreChain Advanced A, 2026-12-02

## Round 1 — Gemini web, factual verification (commit 34367d0)

- Channel: Gemini web (fresh conversation), Windows C, account confirmed
  luozhi0129@gmail.com.
- Conversation: https://gemini.google.com/app/78f5ab0fabf9568b
- Completed 2026-12-02 10:31 +08 (harness-measured). Lease
  891206e6eae50b91f9db1ef4f0c290c5, generation 11; window closed and
  verified empty before release.
- Findings: no P0. One P1 (uqor-only denom and send-only stated as
  demonstrated guarantees while evidence only covers uqor MsgSend
  refusals). P2s: outer-code nuance (post-revoke txCode 10 vs limit
  refusals code 0); "no limit checks" framing; one P2 ("unbound or
  refused" table wording) traced to a transcription typo in the review
  brief — README and VIDEO-SCRIPT already read "revoked", verified by
  grep, no change needed. P3s: mark `verify` as the zero-config judge
  command; add approval-queue.json cut to the video. Arithmetic and
  known-limits checks passed; expiry noted as configured-not-tested.
- Disposition: P1/P2/P3 fixes applied to README.md and VIDEO-SCRIPT.md
  (scope qualification, outer-code clarification, framing, zero-config
  note, queue cut, expiry qualifier). New version committed after
  re-running tests and chain verify; round 2 binds to the new commit.

## Round 2 — AWS Quick Smart, adversarial review (commit 020a136)

- Channel: AWS Quick Smart via quick.aws.com existing session (account
  388766928125), Windows C. Conversation:
  https://quick.aws.com/sn/account/388766928125/start/chat?conversationId=463f550a-481b-478d-8f37-dc8df601d279
- Completed 2026-12-02 10:35 +08 (harness-measured). Lease
  9ea6ac03370931bae99fcc2ef45d346e, generation 14; window closed and
  verified empty before release.
- Findings arbitrated by local evidence: cover image and LICENSE P0s were
  review-pack omissions (cover.svg and MIT LICENSE exist in repo);
  cover.png (1200x630) rendered and committed. Real fixes applied:
  raw REST responses for all six attempts + revoke bundled as
  evidence-raw.json (testnet-endpoint longevity P0); approval-queue.json
  was gitignored — now committed as the demo snapshot; README states
  bills.json has exactly five bills and the evidence table is exhaustive,
  labels the paired boundary tests, points to pay() in src/live.mjs,
  switches reproduce to npm ci (lockfile already committed; engines
  >=22 already in package.json), and names the canonical submission
  testnet address. Scope honesty: no claim found exceeding the evidence.
- Remaining P0s after fixes: public repo push and video (mechanics,
  in progress). Round 3 final acceptance binds to the pushed version.

## Round 3 — Gemini web, final acceptance (pushed commit 35c19bc)

- Channel: Gemini web (fresh conversation), Windows C, account confirmed
  luozhi0129@gmail.com. Conversation:
  https://gemini.google.com/app/011e891e1a427d1c
- Completed 2026-12-02 10:38 +08 (harness-measured). Lease
  7c4a6270f5994e18a20d962b46ebfeb8, generation 12; window closed and
  verified empty before release.
- Verdict: no P0 blockers; submit after listed fixes. Fixes applied:
  README marks fail-closed as client-side classifier behavior; public
  repo verified unauthenticated (HTTP 200, remote HEAD 35c19bc via
  ls-remote); video rebuilt to 160s with a live REST lookup scene
  (chain qorechain-diana, api-testnet.qore.host) showing a refusal hash
  resolving on the live testnet. Cover.png kept for form upload.
  Form double-check list carried into the submission step.

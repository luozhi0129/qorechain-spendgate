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

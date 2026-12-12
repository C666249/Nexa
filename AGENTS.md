# Nexa development handoff

2026-12-12: user explicitly authorized Stable 156 via existing fixed-signature workflow. Keep original release security and never publish another version without appropriate authorization. 156 application base is the tested candidate a82df4c; no 154 wholesale merge. Read HANDOFF.md latest section.

## agent-core-next

Read HANDOFF.md and AGENT_*.md before editing the harness. Branch from c3a9dc371bd8ec593c9db4d6177c0582260be165 (nexa-stable-153). Keep 154 for comparison only. Use GitHub branch CI for this development track. Never publish Stable, change the signer, bump a release version or change FMV without explicit acceptance and release authorization.

Write failing boundary tests first. Preserve 153 retrieval, current reminders, memory consent and old chats. Run node --test tests/*.test.cjs tests/*.test.js and compare every mirrored asset. Model prose never proves a mutation. Require local authorization, real receipts and readback. Never replay an uncertain write. Update HANDOFF.md each stage with code SHA, tests, remaining risks and rollback. Distinguish fixture, provider, build and device results.

Nexa is an independent app derived from the To-Do 1.40.6 data/function baseline. Continue only from the newest Nexa full-source handoff; never rebuild from memory or modify an unrelated To-Do source tree.

Read in order: `WORKFLOW.md` → `DELIVERY_RULE.txt` → `PROJECT_STATE.md` → `README-NEXA.md` → newest `dev-logs/nexa-*`.

Hard constraints:
- Stable/production-channel identity stays `com.nexa.app`; Beta stays `com.nexa.app.beta` with `Nexa β` and β launcher icon.
- Do not rename persisted keys, IDs, backup/restore schema, or rewrite business logic merely for branding.
- Keep WebView `ui/` assets and `android/app/src/main/assets/` mirrors synchronized.
- Work through implementation, self-review, regression and packaging in one round whenever possible.
- A ZIP named Stable denotes the production identity/source channel; do not claim release-signing or real-device acceptance unless those checks actually ran.

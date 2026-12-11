# Stable 1.0.138 / 138

Base stable 7685abf (1.0.137). Keep the previous app ID, signing and update pipeline.
No changes to FMV, the keyboard, history activity rules or existing workspace keys.

## Task execution
- Compound requests are routed to a bounded plan of allowlisted tools. The local executor validates arguments and known references again, confirms writes and checks receipts. Existing single actions, attachment import and specialized output paths remain available.
- Multi-day study tasks use up to eight recent matching notes, 1,500 characters each. The selected model returns a structured summary and daily checklists. The user reviews dates and time before local creation. Native schedule success and reminder-store readback are both required. This verifies scheduling, not OS delivery.
- Only successful steps advance the card. The trace, card, results and pending confirmation remain separately owned. Checkpoints use typed history rows. After interruption or closing the sheet, resume is explicit. An ambiguous in-flight creation cannot be replayed automatically. No background service or autonomous process resurrection.
- Reopening a session does not advance its activity date. A restored plan needs an explicit tap to resume. Expired schedules or independently edited targets require manual reconciliation.

## Retrieval and versions
- Local phrase and bilingual concept expansion, lexical overlap weighted by document frequency, heading context and deduplication. This is bounded offline ranking, without a vector service. Respect disabled retrieval, approved docs, credential filter and 6,500-character recall budget. Try “检索记忆：六级” for file and line references.
- Independent private atomic journal with up to 100 changes / 1.5M characters. Agent changes are compared record by record before undo. Memory revisions also cover manual Markdown editing and accepted candidates. Recovery writes a new revision. Version data stays on device, outside the prior backup format. User can clear the journal.
- Scope is Agent operations and memory documents. The native short undo remains authoritative for deleted notes with media. Later manual edits are never silently overwritten. Existing layout positions and external files are outside record-level undo.

## Verification before push
- Node suite 327/327. JS parsing and byte-for-byte asset comparison passed.
- Chromium phone viewport with actual web app and simulated provider / Android bridge. Confirmed 3/5 before approval, 4/5 on a scheduling failure, reload and resume to 5/5 with exactly three todos. Also checked generic search/read/write, conflict rejection, single reminder undo, memory rollback, local semantic search and cancellation with a late provider response.
- Android compilation, signing, release roundtrip and channel checks run in publish-stable.yml. Physical device, production provider and actual notification delivery require separate verification.

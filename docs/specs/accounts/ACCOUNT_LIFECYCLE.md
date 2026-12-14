# Account registration, marketing and deletion

Updated 2026-12-14. Current implementation uses the existing users table only. No database migration, new columns or new tables are required or authorized for this phase.

## Current contract

The private operator is הרב איתן שנרב; privacy requests go to shnerb.books@gmail.com, contact or footer WhatsApp. Google and NextAuth v4 authentication are unchanged.

Registration validates literal marketingConsent: true beside the clearly named registration button and stores it on User. The existing database default is left unchanged; application registration always passes consent explicitly. This is one preference for email and SMS together.

PATCH /api/users/profile/:id accepts profile fields only and never changes consent. PATCH /api/users/preferences/:id accepts exactly one marketingConsent boolean; false is saved as false. Both routes retain API-secret protection. The BFF derives the user ID from its verified server session.

The preference checkbox edits a local draft. Only “שמירת העדפות” sends a request; “ביטול שינויים” resets the draft locally. Only a confirmed response changes the user store. Failure preserves the draft for retry without claiming success. Profile saves do not save a marketing draft.

DELETE /api/users/:id requires confirm: true and physically deletes the existing user row. It returns deleted: true and marketingConsent: false only after deletion succeeds. It does not touch contact messages, correspondence, activity/draw entries or backups. There is no separate consent history or suppression record after deletion in this phase.

JWT reads check the current profile without persistent caching. A registered token is rejected if its immutable user ID is missing or replaced, including after re-registration. Browser sign-out follows a validated deletion result; other existing sessions cannot reuse the deleted ID on later server requests.

## Deferred work

At the user's explicit request, consent-event history, persistent suppression lists, notice-version evidence, retention policy and database default changes are deferred to the sibling frontend's docs/planning/backlog.md. The unused Prisma models, draft migration and runtime dependencies were removed. Registration, opt-out and deletion must not depend on these deferred tables.

No campaign provider is connected. Current marketing recipients must come from existing active users with marketingConsent: true. Removing consent excludes the user; deletion removes that profile from the active list. External provider synchronization, old exports/queues and durable unsubscribe records must be resolved before enabling campaigns. Historical email consent must not automatically be treated as evidence for starting SMS campaigns.

## Rollout and verification boundary

The frontend is configured to call a remote Core API. These local changes must be present on that service before live mutations can work. A read-only schema check found the existing marketingConsent column and no proposed history/suppression tables; the current implementation no longer requires them. No production mutation, account deletion, migration or deployment was performed as a test.

Use isolated HTTP tests with a mocked User model and desktop/mobile browser flows with fictional sessions/backend data. The tests cover explicit consent, cancellation surviving profile edits, confirmation, old-session rejection and persistence failures. Real Google OAuth, live service rollout, backups and a future campaign provider require separate verification.

Local verification on 2026-12-14: frontend check passed with 63 unit cases; backend build and 13 isolated HTTP cases passed. Fourteen production-build desktop/mobile Chromium cases passed for explicit save/cancel, preserved opt-out through profile edits, failed saves/deletions, confirmed deletion, old-session rejection and accessibility. Screenshots of the updated preference controls were inspected. No live user mutation, database schema change, commit or deployment was performed.

# Approval Workflow

PRD §14, §16. `docs/modules/submissions`, `approvals`, `duplicate-detection`, `discovery`, `notifications`.

---

## Core rule
**All user-created family submissions must pass approval before becoming verified canonical data**, subject to explicitly authorized administrative import policy. **Never auto-approve** AI extraction, duplicate match, proposed master data, or imports. **Users cannot approve their own submissions.** **Only authorized Admin/Super Admin approve; Support cannot.** **Nothing silently overwritten.**

## Statuses (PRD §14.1)
`DRAFT · SUBMITTED · UNDER_REVIEW · APPROVED · REJECTED · NEEDS_CORRECTION · RESUBMITTED · WITHDRAWN`.

## Flow
```
USER CREATES DATA -> (review/confirm; AI not auto-submitted) -> SUBMITS
-> PENDING REVIEW (SUBMITTED) -> UNDER_REVIEW (ADMIN)
   +-> APPROVE -> CANONICAL UPDATED (transactional) -> USER NOTIFIED -> events (post-commit)
   +-> REJECT (mandatory reason) -> USER NOTIFIED -> CORRECTION -> RESUBMIT
   +-> NEEDS_CORRECTION -> correction -> RESUBMITTED
```
User may edit draft/rejected; **rejected remain historical**; original submission + evidence preserved.

## Review screen (PRD §14.3)
Complete submission; contributor info; **compare existing vs proposed**; relationships; **uploaded evidence**; **check possible duplicates**; approve; **reject w/ mandatory reason**; request corrections; **internal review comments**; **previous review history**.

## Approval integrity (PRD §14.4)
- Can't approve own; Support can't; only authorized Admin/SA.
- **Every decision logged.** Status history recorded.
- **Approval is transactional** (`$transaction`): canonical `person_*` + `relationship_registry` + claims + `submission_change_set` applied + status + audit + outbox, atomically. **Consistent canonical + relationship updates.**
- **Existing conflicting assertions not silently overwritten** (kept; conflict visible).
- **Rejected submissions remain for historical review.**
- **Approval events (discovery + notification) only after successful commit** (outbox; idempotent).

## Duplicate detection (PRD §16)
Before creating canonical, search signals (exact/normalized/alternate/phonetic name, approx birth, location, father/mother/spouse/siblings/family). Show possible matches. Options: link existing / new / submit duplicate review. **Score never auto-merges.** `identity_resolution`; **merge = authorized review + immutable `identity_merge_audit`.**

## Proposed master data (PRD §11)
New Gothra/community → pending → admin approve/reject/map → then in dropdowns. **Not auto-published; originals retained.**

## Admin bulk (PRD §15)
Separate module; modes validation-only / pending-submissions / **approved-direct (authorized; record admin+source+authority+reason)**; async; idempotent; **never silently overwrite canonical.**

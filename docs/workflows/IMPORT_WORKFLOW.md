# Import Workflow

PRD §12, §15. `docs/modules/user-import`, `admin-bulk-import`, `submissions`, `approvals`. **Async, idempotent, approval-preserving.**

---

## Formats & template
`.xlsx` + `.csv`. Official downloadable template with sheets: Individual Details, Names & Aliases, Parents & Ancestors, Siblings, Spouses, Children, Gothra & Community, Locations, Evidence. **Multiple spouse/sibling rows.** **Stable row references / external import identifiers.** Size + row limits. Private original file preserved. Validate type + content.

## User import (PRD §12)
1 Open Import Family Data → 2 download template → 3 fill → 4 upload → 5 validate → 6 **preview** → 7 **row-level errors** → 8 correct/re-upload → 9 confirm → 10 **create submission + import job** → 11 **through normal approval** → 12 status. **Error report download. Nothing silently discarded.**

## Validation (PRD §12.3)
Mandatory fields; data types; date formats; **duplicate candidates**; relationship references; **invalid spouse references**; missing info; unsupported values; size/row limits. Row-level errors; **don't bypass approval.**

## Integrity (PRD §12.4)
Validate before processing; **batch processing**; **idempotency keys**; **no duplicate creation on repeated upload**; original file preserved; **import history**; **not bypass admin approval.** `import_job` + `import_job_row` + `import_error_log`.

## Async (PRD §15.1–15.2, §5.2)
**Not one synchronous Vercel request.** `import_job` id; status; row status; **retry**; failure reporting; duplicate detection; progress; cancellation where safe; summary. Recoverable processor. `JOB_WORKER_SECRET`. No indefinite requests.

## Admin bulk (PRD §15) — separate module
Upload large `.xlsx`/`.csv`; template; validate; preview; duplicates; map people/relationships; import new/spouses/children/ancestors/gothra; detailed reports. **Independent from user import.** Modes: **VALIDATION_ONLY · PENDING_SUBMISSIONS · APPROVED_DIRECT** (restricted to authorized Admin/SA; **record importing admin, source, authority, reason**; **never silently overwrite canonical**). Map existing + import new. Imported data still audited. `job_type=ADMIN_BULK`.

## Approval
Imported user data follows normal approval. No silent canonical overwrite. Audit. Retry-safe.

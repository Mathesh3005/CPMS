# CPMS Backend Bug Report

**Assessment date:** 2026-11-28. Findings distinguish reproducible defects from coverage/operations gaps. No destructive tests were run and the existing developer database was not reset or modified.

## Summary

No new functional, validation, transaction, or database-integrity defect was reproduced in the passing 76-test Maven suite or the three read-only local smoke checks. This is not proof that all behavior is defect-free: 11 documented operations lack HTTP integration coverage, the existing `cpms_db` was not queried, and Postman was unavailable.

## Confirmed defects

| ID | Category | Severity | Reproduction / evidence | Root cause | Fix status |
|---|---|---|---|---|---|
| — | — | — | No confirmed open defect was reproduced in the exercised scenarios. | — | No new production-business-logic fix was made during this report-writing continuation. Current working-tree controls and tests are summarized in `FIXES_CHANGELOG.md`; historical before/after behavior is not available from this test run. |

## Open verification items (not confirmed bugs)

| ID | Area | Severity | What remains unknown | Next action |
|---|---|---|---|---|
| GAP-01 | Employee API | Coverage gap | `PUT /employees/{id}` and `GET /employees/search` were not called over HTTP. | Add positive, validation, cross-user, and invalid-ID integration cases. |
| GAP-02 | Team API | Coverage gap | `GET /teams`, `GET /teams/{id}`, `PUT /teams/{id}`, deactivate, member listing, and team search were not called over HTTP. | Add endpoint and role/duplicate/case-insensitive boundary coverage. |
| GAP-03 | Project API | Coverage gap | `PUT /projects/{id}`, project-team listing, and the distinct `/projects/search` route were not called over HTTP. | Cover update immutability, project-scope checks, pagination and archived state. |
| GAP-04 | Existing database | Unverified | Testcontainers and application health passed, but the actual `cpms_db` migration/schema state and repository operations were not directly queried. | With explicit developer approval and a safe read-only account, verify connectivity, Flyway version, schema validation, constraints, and representative reads; do not migrate/reset without authorization. |
| GAP-05 | Deployment/security | Unverified | Login rate limit, production CORS/OpenAPI/TLS headers, runtime DB grants, and dependency CVEs were not verified in deployed infrastructure. | Follow open items SEC-01 through SEC-05 in `SECURITY_AUDIT_REPORT.md`. |
| GAP-06 | Postman | Not run | Collection templates are prepared, but Postman/Newman is not installed and no credentials were supplied. | Import the collection/environment, populate temporary local test accounts/IDs, execute against a disposable local stack, and save the runner result. |

## Verified protections / regression scenarios

- Missing bearer token is rejected with 401; role and object-scope checks return 403/404 as expected in the tested scenarios.
- Notification list/read/read-all operations are recipient-scoped; cross-user read returns 404 without changing the row.
- Project membership, task assignment, archive, duplicate membership, and inactive-employee cases are exercised with expected status and relevant database assertions.
- V7 prevents ordinary activity-log update/delete/truncate; activity feed identifies actor/action/target/time and does not include credentials in the tested response.
- V8 enforces case-insensitive team-name uniqueness at the database layer.
- These are verified cases, not a complete negative/boundary matrix for all endpoints.

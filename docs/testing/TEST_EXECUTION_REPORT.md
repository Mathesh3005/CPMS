# CPMS Test Execution Report

**Assessment date:** 2026-11-28. All test counts below are from the completed `mvnw.cmd clean verify` run against the current backend worktree.

## Maven results

| Suite | Tests | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Unit tests (Surefire) | 53 | 53 | 0 | 0 |
| Integration tests (Failsafe/Testcontainers) | 23 | 23 | 0 | 0 |
| **Total** | **76** | **76** | **0** | **0** |

- Result: `BUILD SUCCESS` for `clean verify`; no failed assertions or skipped tests.
- Integration tests start the Spring application on random ports and use disposable PostgreSQL `18.6-alpine` Testcontainers. Flyway applies the migrations through V8; Hibernate validates the schema. Database tests include constraints, migration behavior, repositories, transaction rollback, and activity-log protections.
- API HTTP integration evidence covers 31 of 42 documented operations. See `POSTMAN_TESTING_REPORT.md` for the per-route matrix.
- Test coverage percentage was **not measured**; no JaCoCo report was generated in this run.

## Live local smoke (read-only)

| Request | Actual result | Interpretation |
|---|---|---|
| `GET http://localhost:8080/actuator/health` | 200, `status=UP`; liveness/readiness groups | App health endpoint reachable. Health details/components are hidden. |
| `GET http://localhost:8080/api/v1/employees` without credentials | 401, generic JSON error | Protected endpoint rejects anonymous request. |
| `GET http://localhost:8080/swagger-ui/index.html` | 200, Swagger UI HTML | Local dev documentation is public; production profile disables docs by default. |

Local smoke headers included `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY`. This was HTTP localhost, not a TLS/deployment-header verification.

## Database and application boundaries

- Testcontainers integration evidence validates PostgreSQL migrations through V8 and Hibernate schema validation in the isolated test database.
- The developer database `cpms_db` was **not reset, dropped, migrated, or directly queried**. `/actuator/health` reported UP but does not establish the version/schema of that separate database.
- The test suite contains non-destructive DB assertions for notifications, project archive state, soft removals, activity timestamps, uniqueness, append-only triggers, and rollback behavior.
- No application process was started/stopped by this report continuation. The already-running localhost application received only the three GET smoke requests above.

## Tooling and limitations

- Postman and Newman were not installed (`Get-Command postman,newman` returned no executable). The 51-request collection was not run; Postman pass/fail count is therefore **0 executed**, not 0 failures.
- No OWASP Dependency-Check/SCA/CVE scan was run. Successful dependency resolution/build is not a vulnerability scan.
- No load/DoS, production, destructive SQL, exhaustive invalid type/null/method, or full property-level authorization testing was performed.
- No N+1 profiling/query-count assertion was produced; lazy loading/query behavior was not profiled under production-like data volume.

## Remaining risks and required follow-up

1. Exercise the 11 uncovered operations and complete the role/input boundary matrix.
2. Run the provided Postman collection in a safe local/staging environment with temporary credentials and seeded IDs; archive the runner output.
3. Verify `cpms_db` connectivity/migration version only after confirming the intended target and using read-only checks.
4. Verify production profile, CORS allow-list, Swagger-off setting, edge login throttling, TLS/HSTS, and least-privileged DB grants.
5. Run a current dependency CVE scan and add JaCoCo if coverage percentages are required.

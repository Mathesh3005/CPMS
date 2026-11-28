# CPMS Backend – Local Release Checklist

1. Back up the current `D:\CPMS\cpms-backend` folder before replacing anything.
2. Extract this archive into a new folder first; inspect the source before copying it over the working tree.
3. Confirm `.env` values are local/deployment-specific and do not commit secrets.
4. Start PostgreSQL and verify `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`.
5. Start Docker Desktop/WSL before running Testcontainers integration tests.
6. Run `./mvnw.cmd clean verify` from PowerShell (or `mvnw.cmd clean verify`).
7. Inspect Surefire and Failsafe reports; confirm test counts, failures, errors, and skipped tests.
8. Start the application with the intended Spring profile and verify `/actuator/health`.
9. Smoke-test login, role boundaries, project archive guards, team roster authorization, task APIs, and notification ownership isolation.
10. Configure exact frontend CORS origins, production JWT secret, database credentials, and production Swagger policy.

Do not deploy until the local build and integration tests pass against the target PostgreSQL version.

## Additional release gates for this candidate
11. Before V8, run the duplicate-case query in `BACKEND_COMPLETION_NOTES.md` and resolve any collisions.
12. Confirm Flyway applies V7/V8 successfully on a production-like database backup.
13. Apply the Nginx/API-gateway login rate limit from `deployment/nginx/cpms-rate-limit.conf` (or an equivalent distributed edge control). Ensure the backend is not directly internet-accessible around the gateway.
14. Verify `OPENAPI_ENABLED` remains false in production unless an approved temporary exception exists.
15. Verify PM employee responses omit `phone`; verify PMs receive 403 for global team membership changes and cannot fetch global team roster.
16. Verify application DB role cannot alter schema or disable triggers; ideally grant runtime role only SELECT/INSERT on `activity_logs`.

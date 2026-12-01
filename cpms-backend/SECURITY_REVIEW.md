# CPMS Backend – Security Review / Release Notes

## Controls implemented in this source
- Stateless JWT authentication and role-based service authorization.
- Project visibility and ownership checks; archived projects reject mutations.
- Inactive accounts cannot be linked to employee profiles; inactive employees cannot be assigned to projects/teams/tasks.
- Global team roster access is restricted to admins and active team members. Project managers cannot view or mutate global team membership, which is shared across projects; project-scoped membership APIs remain the intended manager workflow.
- Notification reads and updates are scoped to the authenticated recipient.
- Activity events are written transactionally with mutations. Activity repository has no update/delete methods, and PostgreSQL V7 triggers reject UPDATE, DELETE and TRUNCATE.
- Project-manager employee detail/search responses redact phone numbers.
- Team names are checked case-insensitively in service logic and protected by V8 unique index.
- Production OpenAPI/Swagger is disabled by default.
- Production CORS requires explicit `CORS_ALLOWED_ORIGINS`; wildcard origins are rejected.

## Operational control still required
Login throttling is configured at the edge, not inside this application. Apply `deployment/nginx/cpms-rate-limit.conf` (or equivalent WAF/API gateway policy) to `/api/v1/auth/login`. Ensure the edge is the only public ingress to the backend, preserve client IP headers only from trusted proxies, and tune thresholds to observed traffic. A distributed rate limiter can be added later if login traffic must be limited independently of the ingress layer.

## Known boundaries / residual risks
- Project/team/employee mutations are audited, but team/employee lifecycle events do not yet create user-facing notifications. Task assignment and relevant project events do.
- Activity-log triggers protect ordinary UPDATE/DELETE/TRUNCATE operations. A database superuser can disable triggers or alter the schema; for stronger tamper resistance, use a dedicated migration owner and grant the runtime DB role INSERT/SELECT only on `activity_logs`, with no ownership or DDL privileges.
- V8 requires pre-deployment duplicate-case cleanup as documented in `BACKEND_COMPLETION_NOTES.md`.
- Validate CORS allow-list, JWT secret entropy/rotation, DB least privilege, TLS, backup/restore, and secret management in the target environment.

## Verification status
This environment has no Maven executable and the Maven Wrapper distribution is not cached. A fresh `clean verify` could not be run here. The code and migrations must be validated on the developer machine with Java 21, Maven Wrapper, PostgreSQL 18, and Docker Desktop/WSL for Testcontainers. Do not label this package production-ready until the build, all tests, migration dry-run, and role-based smoke tests pass.

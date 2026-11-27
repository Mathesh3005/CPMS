# CPMS Backend Implementation Status

**Assessment basis:** Production Java sources, controller route annotations, DTOs, entity/repository definitions, configuration, migrations V1–V6, and current test-source structure. Product plans/README claims are not treated as proof of implementation. Status is limited to this repository; no external deployment/runtime was inspected.

## Status matrix

| Area | Status | Evidence / boundary |
| --- | --- | --- |
| Authentication/login | Implemented | Public `POST /api/v1/auth/login`, request validation and email normalization, AuthenticationManager/BCrypt, DB active-state check, last-login timestamp, DTO response. |
| JWT authentication | Implemented | HS256 JJWT signing/validation, Base64 key with >=32 decoded bytes, expiration, `token_type=access`, normalized subject, filter and database-backed user/authorities. No refresh or revocation API. |
| Employee profile management | Implemented | Employee controller/service/repository/DTOs; create/read/search/update/deactivate. Profiles are separate from accounts; optional unique link to existing EMPLOYEE account. No employee email field or user-registration flow. |
| Team management | Implemented | Team lifecycle, paged search, current memberships and `removed_at` history; active team/employee checks; scoped PM membership permissions. |
| Project management | Implemented | Create/read/search/update/status/archive with role/ownership visibility, status and priority, date/URL/code validation. |
| Project assignments | Implemented | Explicit employee/team assignment routes; duplicate/active/archived checks; manager/team do not imply employee membership. Team links retain removal history; project member rows are current-only. |
| OpenAPI/Swagger | Partially implemented | Bearer scheme, UI/docs security routes, controller tags, and detailed login responses are configured. Management controllers have limited per-operation request/response/error annotations; this handoff is the more complete source-verified contract. |
| Task management | Persistence foundation only | `Task` entity, enums, `TaskRepository`, V5 table and FK exist. No production task controller, application service, DTOs, task CRUD, task status API, or task authorization workflow. Task repository is used to prevent removing members with assigned tasks. |
| Notifications | Persistence foundation only | V6 table, `Notification` entity, enum, and repository exist. No notification controller/service/DTO or user-facing API. |
| Activity history | Persistence foundation only | V6 table, `ActivityLog` entity, repository and indexes exist. No activity API/service; management service changes do not currently write activity rows. The migration comments recommend INSERT/SELECT database privileges but do not grant them. |
| User administration | Pending | User entity/repository and login lookup only. No account CRUD, provisioning, registration, password change/reset, or role administration endpoints. |
| Frontend | Not part of backend repository | No Angular source or frontend contract tests. This handoff documents integration recommendations only. |

## Implemented API surface

All implemented application URLs are documented in [API_CONTRACT.md](API_CONTRACT.md):

- Authentication: `POST /api/v1/auth/login`.
- Employees: create, read by ID, list/search with paging/filters, update, deactivate.
- Teams: create, read, list/search with paging/filters, update, deactivate, add/remove/list members.
- Projects: create, read, list/search with paging/filters, update, status, archive, add/remove/list project members, assign/remove/list project teams.
- Operational public routes: health, Swagger/OpenAPI, CORS preflight.

No task, notification, or activity endpoints were found in production controllers; do not expose those as frontend screens expecting backend APIs.

## Authorization and security state

- Spring Security is stateless; CSRF, form login, and HTTP Basic are disabled. `PasswordEncoder` is BCrypt strength 12.
- Login and health/Swagger/OPTIONS routes are public; all other requests require JWT authentication.
- Filter reloads user and role from the database; it does not rely on client-provided role claim for authorities.
- Domain service rules enforce admin writes, project ownership, employee self-profile access, project membership visibility, active employee/team/project assignment rules, and task assignee safeguards.
- Error responses are normalized and sensitive internal error details are not returned. Inaccessible employee/project resources can resolve to 404.
- Existing limitations: no access-token revocation/refresh, login rate limiting/lockout workflow, registration, reset, or credential lifecycle API. These are not evidence of an exploitable bypass but are production product/security decisions to resolve before broad external use.

## Validation and database state

- Request DTOs apply Jakarta Bean Validation; service methods enforce uniqueness, normalization, account roles/status, dates, URL scheme/host, visibility/ownership, active assignment rules, and task-assignment restrictions.
- Flyway migrations V1–V6 are present and define ten tables. V1 is an intentional no-op; V2–V6 create identity, employee, team, project, task, notification, and activity schemas.
- `spring.jpa.hibernate.ddl-auto=validate`; Flyway validate-on-migrate is enabled. No migration V7 exists and no migration was created for this documentation task.
- `tasks(project_id, assignee_id)` → `project_members(project_id, employee_id)` composite FK must remain intact.

## Known bugs

No additional runtime defect was confirmed during this source-based handoff review. The pending modules and security/product limitations below are implementation gaps, not claims that a specific runtime bug was reproduced; this assessment is not a penetration test.

## Tests and verification evidence

Test source includes authentication service/controller/JWT/filter tests, employee/team/project service tests, a Testcontainers database migration/context test, JWT HTTP integration tests, and `CoreManagementIntegrationTest` with a random-port real application/security chain. `AbstractIntegrationTest` specifies PostgreSQL `18.6-alpine`, `@ActiveProfiles("test")`, and `@Testcontainers(disabledWithoutDocker = true)`; the local development database is not the integration database.

The immediately preceding implementation handoff reported `mvn verify` passing with 58 Surefire tests and 18 Failsafe integration tests, no failures/errors/skips, and PostgreSQL Testcontainers available. This documentation-only task did not rerun Maven, so treat that as prior verification evidence, not a fresh test execution. Docker-unavailable runs can skip Testcontainers classes; inspect Maven reports/summary before claiming integration verification.

## Issues / work to resolve before wider production use

1. Decide and implement account provisioning, password reset/change, token refresh/revocation, and login abuse controls; there are currently no endpoints/workflows for these.
2. Implement task APIs/service-layer authorization before building task UI. Keep the composite project-member FK and handle reassignment/unassignment before member removal.
3. Implement notification delivery/read APIs and activity-log write/read integration if those are required; current entities/repositories alone do not provide product behavior.
4. Confirm operational production values: database credentials, high-entropy Base64 `JWT_SECRET` (>=32 decoded bytes), expiration policy, explicit CORS origin list, TLS, and secret management.
5. Normalize the physical source locations of `TeamRepository` and `TaskRepository` to match their declared domain packages for maintainability (not a current endpoint blocker).
6. Agree with Angular on role-appropriate navigation, 404 concealment, 409 conflict handling, token storage policy, and handling of plain-list membership endpoints versus paged collections.
7. Expand per-operation OpenAPI annotations for employee, team, project, and assignment routes if generated Swagger is expected to serve as the complete frontend contract.

## Frontend readiness conclusion

The auth, employee, team, project, and explicit assignment endpoints have a usable DTO-based contract for Angular integration, subject to environment configuration and pre-provisioned accounts. Task/notification/activity features cannot be integrated against current APIs. Before launching frontend auth in a deployed environment, confirm the frontend origin is configured in CORS and user/employee-account associations are prepared.
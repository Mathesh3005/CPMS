# CPMS Backend – Working Build Notes

## Included modules
- Authentication/JWT and role-based authorization
- Employee profiles
- Teams and team memberships
- Projects, project members, and project-team assignments
- Tasks, task assignment, status/priority operations
- Notification inbox, unread count, mark-read and mark-all-read
- Task activity audit writes and project activity feed

## Task event behavior
Task creation, updates, status changes, priority changes, assignment and unassignment now write an activity-log record in the same database transaction as the task mutation. Task assignment/unassignment also creates a notification for the affected employee's linked user account (excluding self-notifications). Notification recipient identity is never client supplied.

Activity feed: `GET /api/v1/projects/{projectId}/activity`. The controller first calls the project service's access-checked `get` method, so the feed inherits project visibility authorization. The response omits entity graphs and exposes IDs and JSON value snapshots only.

## Notification endpoints
All endpoints require bearer authentication and scope records to the authenticated user:
- `GET /api/v1/notifications?unreadOnly=false&page=0&size=20`
- `GET /api/v1/notifications/unread-count`
- `PATCH /api/v1/notifications/{id}/read`
- `PATCH /api/v1/notifications/read-all`

Page index must be non-negative and page size must be 1–100.

## Security hardening present in this source
- Archived projects reject update/status/member/team mutations.
- Inactive user accounts cannot be linked to employee profiles.
- Team roster access is restricted to authorized administrators, relevant project managers, and active team members.
- Notification read operations are recipient-scoped.
- Activity feed access is project-scoped through the project service.

## Remaining production hardening
- Login rate limiting is not implemented; configure rate limits at the reverse proxy/API gateway.
- Activity-log database-level immutability is not enforced by a trigger/privilege policy. The application writes logs but the repository still has internal update/delete capabilities; restrict DB privileges or add a migration-level trigger before claiming tamper-proof audit storage.
- Task lifecycle events are audited; project/team/employee lifecycle events are not yet comprehensively wired to the activity/notification pipeline.
- PM employee-search responses include phone data; review and minimize personal data exposure according to policy.
- Review Swagger exposure for production profile and configure exact CORS origins, production JWT secret, and DB credentials.

## Verification status
Java 21 is present. Maven Wrapper distribution is not cached in this environment and Maven Central is unavailable here, so a fresh compile/test could not be completed. This archive must be verified locally with:

```powershell
.\mvnw.cmd clean verify
```

Run Docker Desktop/WSL before integration tests that use Testcontainers. Inspect Surefire/Failsafe reports and verify counts, failures, errors, and skipped tests. Do not deploy until local verification succeeds.

## Source boundary
This is a backend-only source package based on the uploaded backend snapshot plus the working notification/security package and task audit/activity feed additions. It does not include the Angular frontend or represent a fresh export of GitHub `main`.

## Additional completion work in this candidate
- Project create/update/status/archive, project member add/remove, and project-team add/remove now write activity events in the same transaction. Manager/member notifications are emitted for relevant project assignment/status events when a recipient account exists (self-notifications are suppressed).
- Team create/update/deactivate and team member add/remove now write activity events. Global team membership changes are administrator-only to prevent project managers from changing membership shared by other projects; project managers cannot view the global roster.
- Employee create/update/deactivate now write activity events.
- `ActivityLogRepository` exposes only `save` and read queries; application code no longer has repository update/delete methods.
- Flyway V7 installs PostgreSQL triggers that reject UPDATE, DELETE, and TRUNCATE on `activity_logs`.
- Flyway V8 adds case-insensitive unique team-name enforcement; service validation now uses `existsByNameIgnoreCase`.
- Project-manager employee search/detail responses redact phone numbers. Admins retain access to the full employee response; employees can access only their own profile.
- Production profile disables OpenAPI/Swagger by default. Set `OPENAPI_ENABLED=true` only when explicitly required.
- `deployment/nginx/cpms-rate-limit.conf` provides an edge rate-limit example for login (5 requests/minute with a burst of 5). Apply it at the reverse proxy/API gateway; it is intentionally not an in-memory application limiter, which would be bypassable across multiple backend instances.

## Event coverage boundary
The event pipeline now records the principal lifecycle and membership mutations listed above, plus all task lifecycle events. Read operations are not audited. Team/employee events are visible through the general activity-log storage/repository but are not exposed as separate team/employee feed endpoints. Notifications are generated for project manager/member assignment and project status/archive events, and task assignment events; team/employee lifecycle notifications are not generated in this build.

## Migration note
V7 and V8 are forward-only Flyway migrations. V8 will fail if the existing `teams` table already contains names that differ only by case. Check for duplicates before deploying:

```sql
SELECT lower(name), count(*) FROM teams GROUP BY lower(name) HAVING count(*) > 1;
```

Resolve any duplicates before applying V8. Do not edit already-applied migrations.

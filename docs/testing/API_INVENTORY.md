# CPMS API Inventory

**Captured:** 2026-11-28. **Source of truth:** backend controllers, DTOs, `SecurityConfig`, service authorization checks, and the local OpenAPI document (`/v3/api-docs`). This inventory describes the current source/API surface; it does not imply that every operation has been executed.

## Summary and authentication

- API base path: `/api/v1`; 42 HTTP operations across 30 paths.
- Roles declared by `Role`: `ADMIN`, `PROJECT_MANAGER`, `EMPLOYEE`.
- `POST /api/v1/auth/login` is the only discovered authentication operation and is public. It accepts `LoginRequest` (`email`, `password`) and returns a JWT access token. Default token lifetime is 900,000 ms (15 minutes).
- No registration, refresh-token, or logout/revocation endpoint was found. The requested `refresh_token` environment variable is an empty secret placeholder only; no refresh flow is implemented and the variable is unused.
- All other API operations require `Authorization: Bearer <access-token>`. The configured `401` and `403` responses use a generic JSON error shape; a live unauthenticated request returned `timestamp`, `status`, `error`, `message`, and `details`.
- Access is further restricted by service-level role and resource-scope checks: admins perform system-wide management; project managers operate on projects they manage and their project resources; employees have scoped access to their own profile and projects/tasks where they are members. Global team membership changes are admin-only. Notification operations are recipient-scoped; project activity is scoped to project visibility. Exact authorization behavior varies by operation and is not expressed as a uniform controller annotation.
- Local runtime: `/actuator/health`, `/v3/api-docs`, and Swagger UI were reachable without credentials. The production profile disables OpenAPI/Swagger by default and requires `CORS_ALLOWED_ORIGINS`; production-profile runtime behavior was not exercised.

## Request models

| DTO | Required fields | Optional/documented fields |
|---|---|---|
| `LoginRequest` | `email`, `password` | — |
| `EmployeeRequest` | `employeeCode`, `fullName` | `department`, `designation`, `phone`, `joiningDate`, `userId` |
| `TeamRequest` | `name` | `description` |
| `ProjectRequest` | `managerId`, `name`, `projectCode` | `description`, `status` (`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`), `priority` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), `startDate`, `endDate`, `repositoryUrl` |
| `TaskCreateRequest` | `projectId`, `title` | `description`, `priority` (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), `startDate`, `dueDate` |
| `TaskUpdateRequest` | `title` | `description`, `startDate`, `dueDate` |
| `TaskAssignmentRequest` | `employeeId` | — |
| `TaskStatusRequest` | `status` (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `COMPLETED`) | — |
| `TaskPriorityRequest` | `priority` (`LOW`, `MEDIUM`, `HIGH`, `URGENT`) | — |
| `ProjectStatusRequest` | `status` (`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`) | — |

Request DTOs use explicit fields rather than binding entities. Generated response DTOs include resource IDs and timestamps; list/search operations return page metadata. Page defaults are `page=0`, `size=20`, with documented bounds `1..100` for page size. Exact response DTO schemas are incompletely described in OpenAPI; consult controller response types and the response examples from integration tests.

## Endpoint inventory

All paths below are relative to the API base path `/api/v1`. Unless noted, the `Authorization` column means a valid bearer JWT is required. “Tested” refers to HTTP-level integration coverage in the passing Maven suite; see `POSTMAN_TESTING_REPORT.md` for evidence and untested operations.

### Authentication (1)

| Method | Path | Request/query | Success response | Authorization |
|---|---|---|---|---|
| POST | `/auth/login` | `LoginRequest` | `200`, `LoginResponse` (`accessToken`); validation `400`, bad credentials `401` | Public; integration-tested |

### Employees (6)

| Method | Path | Request/query | Success response | Authorization |
|---|---|---|---|---|
| GET | `/employees` | `q`, `department`, `designation`, `status`, `page`, `size` | `200`, paged employee responses | Bearer; integration-tested |
| POST | `/employees` | `EmployeeRequest` | `201`, employee response; does not create a login account | Bearer; admin-only creation tested |
| GET | `/employees/{id}` | UUID `id` | `200`, employee response | Bearer; resource-scoped, tested |
| PUT | `/employees/{id}` | UUID `id`, `EmployeeRequest` | `200`, employee response | Bearer; not integration-tested |
| PATCH | `/employees/{id}/deactivate` | UUID `id` | `204` | Bearer; admin path tested |
| GET | `/employees/search` | `q`, `department`, `designation`, `status`, `page`, `size` | `200`, paged employee responses | Bearer; not integration-tested |

### Teams (9)

| Method | Path | Request/query | Success response | Authorization |
|---|---|---|---|---|
| GET | `/teams` | `q`, `active`, `page`, `size` | `200`, paged team responses | Bearer; not integration-tested |
| POST | `/teams` | `TeamRequest` | `201`, team response | Bearer; creation tested |
| GET | `/teams/{id}` | UUID `id` | `200`, team response | Bearer; not integration-tested |
| PUT | `/teams/{id}` | UUID `id`, `TeamRequest` | `200`, team response | Bearer; not integration-tested |
| POST | `/teams/{teamId}/members/{employeeId}` | UUID path IDs | `201` | Bearer; admin success and manager denial tested |
| DELETE | `/teams/{teamId}/members/{employeeId}` | UUID path IDs | `204` | Bearer; admin success and manager denial tested |
| PATCH | `/teams/{id}/deactivate` | UUID `id` | `204` | Bearer; not integration-tested |
| GET | `/teams/{teamId}/members` | UUID `teamId` | `200`, member list | Bearer; not integration-tested |
| GET | `/teams/search` | `q`, `active`, `page`, `size` | `200`, paged team responses | Bearer; not integration-tested |

### Projects (14)

| Method | Path | Request/query | Success response | Authorization |
|---|---|---|---|---|
| GET | `/projects` | `q`, `status`, `priority`, `managerId`, `page`, `size` | `200`, paged project responses | Bearer; integration-tested |
| POST | `/projects` | `ProjectRequest` | `201`, project response | Bearer; manager creation tested |
| GET | `/projects/{id}` | UUID `id` | `200`, project response | Bearer; membership/manager scope tested |
| PUT | `/projects/{id}` | UUID `id`, `ProjectRequest` | `200`, project response | Bearer; not integration-tested |
| POST | `/projects/{projectId}/teams/{teamId}` | UUID path IDs | `201` | Bearer; manager scope and no implicit membership tested |
| DELETE | `/projects/{projectId}/teams/{teamId}` | UUID path IDs | `204` | Bearer; tested |
| POST | `/projects/{projectId}/members/{employeeId}` | UUID path IDs | `201` | Bearer; membership/duplicate/inactive/archived cases tested |
| DELETE | `/projects/{projectId}/members/{employeeId}` | UUID path IDs | `204` | Bearer; tested |
| PATCH | `/projects/{id}/status` | UUID `id`, `ProjectStatusRequest` | `200`, project response | Bearer; tested |
| PATCH | `/projects/{id}/archive` | UUID `id` | `204` | Bearer; tested; archived-project restrictions tested |
| GET | `/projects/{projectId}/teams` | UUID `projectId` | `200`, team list | Bearer; not integration-tested |
| GET | `/projects/{projectId}/members` | UUID `projectId` | `200`, member list | Bearer; tested |
| GET | `/projects/{projectId}/activity` | UUID `projectId` | `200`, activity feed | Bearer; project-scope test passed |
| GET | `/projects/search` | `q`, `status`, `priority`, `managerId`, `page`, `size` | `200`, paged project responses | Bearer; not integration-tested (the distinct `/projects` list filter was tested) |

### Tasks (8)

| Method | Path | Request/query | Success response | Authorization |
|---|---|---|---|---|
| GET | `/tasks` | `projectId`, `status`, `priority`, `assigneeId`, `q`, `page`, `size` | `200`, paged task responses | Bearer; tested with filters/pagination |
| POST | `/tasks` | `TaskCreateRequest` | `201`, task response | Bearer; validation and archived-project cases tested |
| GET | `/tasks/{id}` | UUID `id` | `200`, task response | Bearer; project isolation tested |
| PUT | `/tasks/{id}` | UUID `id`, `TaskUpdateRequest` | `200`, task response | Bearer; admin success and employee denial tested |
| PUT | `/tasks/{id}/assignee` | UUID `id`, `TaskAssignmentRequest` | `200`, task response | Bearer; valid and non-member assignment tested |
| DELETE | `/tasks/{id}/assignee` | UUID `id` | `204` | Bearer; tested |
| PATCH | `/tasks/{id}/status` | UUID `id`, `TaskStatusRequest` | `200`, task response | Bearer; transition and archived-project cases tested |
| PATCH | `/tasks/{id}/priority` | UUID `id`, `TaskPriorityRequest` | `200`, task response | Bearer; tested |

### Notifications (4)

| Method | Path | Request/query | Success response | Authorization |
|---|---|---|---|---|
| GET | `/notifications` | `unreadOnly`, `page`, `size` | `200`, paged notification responses | Bearer; recipient isolation tested |
| GET | `/notifications/unread-count` | — | `200`, `UnreadCountResponse` | Bearer; tested |
| PATCH | `/notifications/{id}/read` | UUID `id` | `200`, notification response | Bearer; owner success and cross-user `404` tested |
| PATCH | `/notifications/read-all` | — | `200`, updated-count response | Bearer; recipient-only effect tested |

### Activity logs (1)

| Method | Path | Request/query | Success response | Authorization |
|---|---|---|---|---|
| GET | `/projects/{projectId}/activity` | UUID `projectId` | `200`, activity feed with actor/action/target/timestamp data | Bearer; project visibility and credential exclusion tested; database immutability tested separately |

## Observed database and security boundaries

- Integration tests use disposable Testcontainers PostgreSQL `18.6-alpine`; Flyway applies V1–V8. Existing developer `cpms_db` was not reset or migrated by this test run.
- V7 activity-log database protections and V8 case-insensitive team-name uniqueness are verified by integration tests.
- Login uses BCrypt with strength 12. JWT signing requires a Base64 secret of at least 32 decoded bytes, uses HS256, validates expiration/type, and loads the user for requests.
- No upload endpoint or outbound repository-URL fetch operation was found during this inventory. `repositoryUrl` is validated as an HTTP(S) URL and stored; SSRF execution was not applicable to observed code paths.

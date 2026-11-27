# CPMS API Contract (Source-Verified)

**Base path:** `/api/v1` for the application API. UUIDs are used for IDs. JSON request/response field names below are the record component names in source. No endpoint is listed unless a production controller mapping exists. Common error body: `{ "timestamp": "...", "status": 400, "error": "Bad Request", "message": "...", "details": {} }` (see Error contract).

## Authentication and operational endpoints

| Method and URL | Request | Response / success | Authentication and role | Validation and errors |
| --- | --- | --- | --- | --- |
| `POST /api/v1/auth/login` | `LoginRequest { email, password }` | `200 LoginResponse { accessToken, tokenType: "Bearer", expiresIn: number (ms), user: { id, email, role } }` | Public | Email required, valid email, max 254; password required, 1–72 chars. 400 validation; 401 unknown/incorrect/disabled account. |
| `GET /actuator/health` and `GET /actuator/health/**` | None | Actuator health document, 200 when available | Public | Actuator health details/components are hidden. |
| `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html` | None | OpenAPI/Swagger UI | Public | Static/API-doc endpoints are permitted by security. |
| `OPTIONS /**` | CORS preflight headers | CORS response | Public | Allowed origin/method/header set is configured, not wildcarded in `prod`. |

Login validates with `LoginRequest`, normalizes email with trim/lowercase, authenticates with Spring's `AuthenticationManager`, updates `last_login_at` only after successful authentication, and returns no password/hash. `expiresIn` is milliseconds and defaults to `900000` (15 minutes).

## Shared conventions

- Except login and the public operational routes above, every endpoint below requires `Authorization: Bearer <JWT>`.
- Role-based authorization is enforced in service logic, not only in the Angular UI. `ADMIN`, `PROJECT_MANAGER`, and `EMPLOYEE` are the source role values.
- `page` is zero-based (default `0`), `size` defaults to `20`, with range `1..100`. Paged output is `PageResponse<T> = { content, page, size, totalElements, totalPages, first, last }`.
- Collections sort by employee full name ascending, team name ascending, and project creation time descending.
- Generic status behavior: invalid DTO/query/path type is 400; missing/invalid/expired token is 401; authenticated but forbidden operation is 403; missing or deliberately concealed resource is 404; duplicate/business/database conflict is 409; unexpected server error is sanitized 500.
- Date values are ISO local dates (`YYYY-MM-DD`); timestamps are ISO instants. Enum values must match the exact uppercase strings below.

## Employee endpoints

`EmployeeRequest = { employeeCode, fullName, department?, designation?, phone?, joiningDate?, userId? }`. Constraints: `employeeCode` nonblank/max 40; `fullName` nonblank/max 160; department/designation max 120; phone max 30; `joiningDate` past or present; `userId` is an optional UUID of an existing `EMPLOYEE` role login. Profile email is not a field. Create does not create a User. `EmployeeResponse = { id, employeeCode, fullName, department, designation, phone, joiningDate, employmentStatus, createdAt, updatedAt }`.

| Method and URL | Query / body | Response / success | Who may use it | Error statuses |
| --- | --- | --- | --- | --- |
| `POST /api/v1/employees` | `EmployeeRequest` | 201 `EmployeeResponse` | ADMIN | 400, 401, 403, 404 for invalid linked user, 409 duplicate code/user link |
| `GET /api/v1/employees/{id}` | UUID path | 200 `EmployeeResponse` | ADMIN/PROJECT_MANAGER any profile; EMPLOYEE only own linked profile | 401, 404 absent or concealed profile |
| `GET /api/v1/employees` | `q?`, `department?`, `designation?`, `status?` (`ACTIVE\|INACTIVE`), `page=0`, `size=20` | 200 `PageResponse<EmployeeResponse>` | ADMIN/PROJECT_MANAGER | 400 invalid enum/page/size, 401, 403 |
| `GET /api/v1/employees/search` | Same filters as list | 200 `PageResponse<EmployeeResponse>` | ADMIN/PROJECT_MANAGER | 400, 401, 403 |
| `PUT /api/v1/employees/{id}` | UUID path; full `EmployeeRequest` | 200 `EmployeeResponse` | ADMIN | 400, 401, 403, 404, 409 duplicate code/user association |
| `PATCH /api/v1/employees/{id}/deactivate` | UUID path; no body | 204, empty | ADMIN | 401, 403, 404 |

Employee `q` searches full name, employee code, department, designation (case-insensitive substring). Department/designation are case-insensitive exact filters. Codes are trimmed/uppercased and checked case-insensitively. A linked account can be set if absent, but an existing link cannot be replaced by update.

## Team endpoints

`TeamRequest = { name, description? }`: name nonblank/max 120, description max 10000. `TeamResponse = { id, name, description, active, createdAt, updatedAt }`. `TeamMemberResponse = { employeeId, employeeCode, fullName, department, designation, joinedAt }`.

| Method and URL | Query / body | Response / success | Who may use it | Error statuses |
| --- | --- | --- | --- | --- |
| `POST /api/v1/teams` | `TeamRequest` | 201 `TeamResponse` | ADMIN | 400, 401, 403, 409 duplicate name |
| `GET /api/v1/teams/{id}` | UUID path | 200 `TeamResponse` | Any authenticated role for active team; ADMIN also sees inactive | 401, 404 absent/inactive concealed |
| `GET /api/v1/teams` | `q?`, `active?` boolean, `page=0`, `size=20` | 200 `PageResponse<TeamResponse>` | Any authenticated role; non-admin results constrained to active teams | 400 invalid parameters, 401 |
| `GET /api/v1/teams/search` | Same filters as list | 200 `PageResponse<TeamResponse>` | Same as list | 400, 401 |
| `PUT /api/v1/teams/{id}` | `TeamRequest` | 200 `TeamResponse` | ADMIN | 400, 401, 403, 404, 409 duplicate name |
| `PATCH /api/v1/teams/{id}/deactivate` | UUID path; no body | 204, empty | ADMIN | 401, 403, 404 |
| `POST /api/v1/teams/{teamId}/members/{employeeId}` | UUID paths; no body | 201 `TeamMemberResponse` | ADMIN; PROJECT_MANAGER only when the team is currently assigned to a non-archived project they manage | 401, 403, 404, 409 inactive team/employee or current duplicate membership |
| `DELETE /api/v1/teams/{teamId}/members/{employeeId}` | UUID paths; no body | 204, empty | Same membership-management rule | 401, 403, 404 |
| `GET /api/v1/teams/{teamId}/members` | UUID path | 200 `List<TeamMemberResponse>` (current memberships only) | Any authenticated role for active team; ADMIN can read inactive team | 401, 404 absent/inactive concealed |

`q` searches team name/description case-insensitively. An employee must be active and the team must be active to add a membership. Removal sets `removed_at`; it does not delete history. Team membership does not create project membership.

## Project and assignment endpoints

`ProjectRequest = { projectCode, name, description?, managerId, status?, priority?, startDate?, endDate?, repositoryUrl? }`. Constraints: projectCode nonblank/max 40; name nonblank/max 180; description max 10000; managerId required UUID; repositoryUrl max 2048 and HTTP(S) pattern. Service validation also rejects dates where end precedes start and repository URLs without an HTTP(S) scheme/host or with embedded user-info. On create, status defaults to `PLANNING`, priority to `MEDIUM`; project code is trimmed/uppercased. Status values: `PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`. Priority values: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.

`ProjectResponse = { id, projectCode, name, description, managerId, status, priority, startDate, endDate, repositoryUrl, archivedAt, createdAt, updatedAt }`.

| Method and URL | Query / body | Response / success | Who may use it | Error statuses |
| --- | --- | --- | --- | --- |
| `POST /api/v1/projects` | `ProjectRequest` | 201 `ProjectResponse` | ADMIN or PROJECT_MANAGER; manager may assign only self; ADMIN can select any active PROJECT_MANAGER account | 400, 401, 403, 404 manager missing, 409 duplicate project code |
| `GET /api/v1/projects/{id}` | UUID path | 200 `ProjectResponse` | ADMIN; owning PROJECT_MANAGER; active EMPLOYEE linked to an employee profile that is a project member | 401, 404 absent/inaccessible |
| `GET /api/v1/projects` | `q?`, `status?`, `priority?`, `managerId?`, `page=0`, `size=20` | 200 `PageResponse<ProjectResponse>` | ADMIN all non-archived; manager scoped to own projects; employee scoped to own active employee profile's explicit memberships | 400 invalid parameter, 401 |
| `GET /api/v1/projects/search` | Same filters as list | 200 `PageResponse<ProjectResponse>` | Same as list | 400, 401 |
| `PUT /api/v1/projects/{id}` | UUID path; `ProjectRequest` | 200 `ProjectResponse` | ADMIN; owning PROJECT_MANAGER (cannot transfer manager) | 400, 401, 403, 404, 409 duplicate code |
| `PATCH /api/v1/projects/{id}/status` | `ProjectStatusRequest = { status }`, required enum | 200 `ProjectResponse` | ADMIN; owning PROJECT_MANAGER | 400, 401, 403, 404 |
| `PATCH /api/v1/projects/{id}/archive` | UUID path; no body | 204, empty | ADMIN; owning PROJECT_MANAGER | 401, 403, 404 |
| `POST /api/v1/projects/{projectId}/members/{employeeId}` | UUID paths; no body | 201 `ProjectMemberResponse { employeeId, employeeCode, fullName, department, designation, assignedAt }` | ADMIN; owning PROJECT_MANAGER | 401, 403, 404, 409 archived project/inactive employee/duplicate member |
| `DELETE /api/v1/projects/{projectId}/members/{employeeId}` | UUID paths; no body | 204, empty | ADMIN; owning PROJECT_MANAGER | 401, 403, 404, 409 employee still has tasks assigned in this project |
| `GET /api/v1/projects/{projectId}/members` | UUID path | 200 `List<ProjectMemberResponse>` | ADMIN; owning PROJECT_MANAGER; project-member EMPLOYEE | 401, 404 absent/inaccessible |
| `POST /api/v1/projects/{projectId}/teams/{teamId}` | UUID paths; no body | 201 `ProjectTeamResponse { teamId, name, assignedAt }` | ADMIN; owning PROJECT_MANAGER | 401, 403, 404, 409 archived project/inactive team/duplicate current assignment |
| `DELETE /api/v1/projects/{projectId}/teams/{teamId}` | UUID paths; no body | 204, empty | ADMIN; owning PROJECT_MANAGER | 401, 403, 404 |
| `GET /api/v1/projects/{projectId}/teams` | UUID path | 200 `List<ProjectTeamResponse>` (current assignments) | ADMIN; owning PROJECT_MANAGER; project-member EMPLOYEE | 401, 404 absent/inaccessible |

Project `q` searches project name, project code, and description case-insensitively; status, priority, and manager filters are exact. Search excludes archived projects and sorts newest-created first. Direct resource access is based on role/ownership/membership; inaccessible IDs are concealed as 404. Archived projects reject new assignments. Project manager and assigned teams do not implicitly become employee project members. `project_members` has no history column: removal deletes the row after checking there are no assigned tasks.

## Authorization summary

| Role | Employee | Team | Project |
| --- | --- | --- | --- |
| ADMIN | Full CRUD-like lifecycle/search/read | Full lifecycle and membership | Full lifecycle, assignments, read |
| PROJECT_MANAGER | Read profiles/search only | Read; membership operations only for teams linked to a non-archived project they own | Create projects assigned to self; read/manage owned projects and assignments |
| EMPLOYEE | Read only own linked profile; no list/search | Read active team data; no writes | Read projects where the active linked employee profile is an explicit member; no writes |

## Error contract

`ApiErrorResponse` fields: `timestamp` (`Instant`), numeric HTTP `status`, reason-phrase `error`, safe `message`, and `details` map. Bean validation returns field-to-message entries under `details`; non-validation errors generally use `{}`. Security entry-point errors are 401 (`Authentication is required`), filter rejection is 401 (`Invalid or expired access token`), login failure is normalized to 401 (`Invalid email or password`), access denial is 403, not found is 404, data/business conflict is 409, and unexpected exceptions return a generic 500 message. Clients should branch on status and field details, not parse arbitrary message strings.

## What is not an API

V6 tables and entity/repository code exist for tasks, notifications, and activity logs, but there are no production controllers or application services for these modules. No Task CRUD, notification inbox, or activity feed URL is currently part of the backend contract.
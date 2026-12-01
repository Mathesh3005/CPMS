# Angular Frontend Integration Guide

This guide targets the implemented CPMS backend API only. Route definitions and authorization are in [API_CONTRACT.md](API_CONTRACT.md); do not infer task, notification, or activity APIs from their database tables.

## Base URL and environment setup

- Local API base URL: `http://localhost:8080/api/v1` (`SERVER_PORT` can change the port).
- Login: `POST /auth/login`.
- Swagger UI: `http://localhost:8080/swagger-ui/index.html`; OpenAPI: `http://localhost:8080/v3/api-docs`.
- Health: `http://localhost:8080/actuator/health`.
- Local backend CORS default allows `http://localhost:4200`. Set `CORS_ALLOWED_ORIGINS` to the exact deployed Angular origin(s); the `prod` profile requires explicit values and rejects `*`. Cookies are not enabled (`allowCredentials=false`); send bearer tokens in the `Authorization` header.
- Set Angular `environment.apiBaseUrl` from the deployment configuration. Do not hardcode a production host in feature services.

There is no public registration endpoint. Seed/provision user accounts through an approved administrative process; employee creation can optionally link an already existing `EMPLOYEE` account using `userId`. The backend expects a Base64 JWT secret of at least 32 decoded bytes and defaults access-token lifetime to 15 minutes; the frontend must not generate or configure signing secrets.

## Suggested Angular structure

A reasonable feature-oriented layout (recommendation, not present in this Java repo):

```text
src/app/
  core/auth/                 auth-api.service, auth-state.service, auth.interceptor, auth.guard
  core/api/                  api-error.model, page-response.model
  shared/models/             login, employee, team, project DTO interfaces
  features/employees/        employee-api.service, employee pages/forms
  features/teams/            team-api.service, membership views
  features/projects/         project-api.service, assignment views
```

Keep transport DTOs separate from UI view models. Use `HttpParams` for optional filters and `HttpClient` for JSON APIs. Do not send JPA entity-shaped payloads beyond the request DTOs below.

## TypeScript interfaces aligned to backend records

```typescript
export type Role = 'ADMIN' | 'PROJECT_MANAGER' | 'EMPLOYEE';
export type EmploymentStatus = 'ACTIVE' | 'INACTIVE';
export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type ProjectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface UserSummary {
  id: string;                  // UUID
  email: string;
  role: Role;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;           // milliseconds, default 900000
  user: UserSummary;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface EmployeeRequest {
  employeeCode: string;
  fullName: string;
  department?: string | null;
  designation?: string | null;
  phone?: string | null;
  joiningDate?: string | null; // YYYY-MM-DD
  userId?: string | null;      // existing EMPLOYEE account only
}

export interface EmployeeResponse {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string | null;
  designation: string | null;
  phone: string | null;
  joiningDate: string | null;
  employmentStatus: EmploymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TeamRequest {
  name: string;
  description?: string | null;
}

export interface TeamResponse {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMemberResponse {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string | null;
  designation: string | null;
  joinedAt: string;
}

export interface ProjectRequest {
  projectCode: string;
  name: string;
  description?: string | null;
  managerId: string;
  status?: ProjectStatus | null;
  priority?: ProjectPriority | null;
  startDate?: string | null;   // YYYY-MM-DD
  endDate?: string | null;     // YYYY-MM-DD
  repositoryUrl?: string | null;
}

export interface ProjectResponse {
  id: string;
  projectCode: string;
  name: string;
  description: string | null;
  managerId: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  startDate: string | null;
  endDate: string | null;
  repositoryUrl: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectStatusRequest {
  status: ProjectStatus;
}

export interface ProjectMemberResponse {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string | null;
  designation: string | null;
  assignedAt: string;
}

export interface ProjectTeamResponse {
  teamId: string;
  name: string;
  assignedAt: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  details: Record<string, string>;
}
```

Match nullability to the API's actual response serialization (nullable profile fields, project fields, and `archivedAt` may be null). For `PUT` endpoints send the complete corresponding request DTO; do not assume PATCH-style partial updates except for the explicit status/deactivate/archive routes.

## Authentication interceptor and route guard

1. Call `POST ${apiBaseUrl}/auth/login` with `{email, password}`; on success retain `accessToken`, `tokenType`, `expiresIn`, and `user`. The response is a bearer access token only; there is no refresh-token endpoint.
2. For protected API requests attach `Authorization: Bearer <accessToken>`. Exclude the login request and unrelated external URLs. Never log the token.
3. Handle 401 centrally: clear the client auth state and navigate to login (optionally preserve an internal return URL). Do not loop/retry a rejected token indefinitely. A 403 means authenticated but not allowed and should not be treated as a login failure.
4. A route guard may use the login response's role for navigation/UI convenience, but the backend remains authoritative; never use a client-supplied role or decoded JWT claim to secure data. The DB role is reloaded by the backend on each authenticated request.
5. Prefer short-lived in-memory token state when feasible. Persisting a bearer token in `localStorage` increases exposure to XSS; if persistence is selected, document its threat model and apply strict CSP/XSS controls. The backend does not set an HttpOnly cookie.

Example interceptor behavior (adapt to the app's Angular version): skip auth routes, clone protected `HttpRequest`, attach bearer header, forward; on status 401 clear session state, and on 403 show a permission message without redirecting to login.

## Navigation hints by role

- `ADMIN`: employee/team/project administration and all assignment workflows.
- `PROJECT_MANAGER`: employee read/search, team read and limited membership operations for teams associated with a project they own, and own-project management/assignments.
- `EMPLOYEE`: own linked profile, active teams, and projects where the linked active employee profile has an explicit project membership.

These are UI affordances, not an authorization contract. Inaccessible employee/project resource identifiers can return 404 by design. A user account with role EMPLOYEE but no linked active employee record cannot gain employee project visibility.

## Search and pagination

All employee, team, and project collection/search URLs accept `page` (zero-based default `0`) and `size` (default `20`, allowed `1..100`). Use response metadata (`totalElements`, `totalPages`, `first`, `last`) to drive pagination; do not infer end-of-list from content length alone.

- Employees: `q`, `department`, `designation`, `status=ACTIVE|INACTIVE`.
- Teams: `q`, `active=true|false`; non-admin results are always scoped to active teams.
- Projects: `q`, `status`, `priority`, `managerId`; project search is role-scoped and excludes archived projects.

Build `HttpParams` only with defined values; encode UUID and query text through Angular APIs. Collection results are `PageResponse<T>`. Team/project membership-list endpoints return plain arrays, not paged responses.

## Error handling and CORS

The API uses a consistent JSON shape: `timestamp`, `status`, `error`, `message`, `details`. Validation failures use 400 with field entries in `details`; 401 means missing/invalid/expired authentication or failed login; 403 means denied operation; 404 may mean absent or intentionally concealed resource; 409 means a uniqueness/state conflict; 500 is generic. Parse the status and details for UI handling; keep user-facing messages safe and do not assume every server error has field details.

For browser requests the backend must allow the exact Angular origin in `CORS_ALLOWED_ORIGINS`. The allowed request headers include `Authorization`, `Content-Type`, and `Accept`; allowed methods include GET, POST, PUT, PATCH, DELETE, OPTIONS. Credentials are disabled, so do not configure `withCredentials` expecting cookie auth. CORS is not a substitute for JWT authorization.

## Frontend integration blockers / dependencies

- Confirm deployed API origin, TLS, `SERVER_PORT`/gateway path, and production `CORS_ALLOWED_ORIGINS` with operations.
- Provision login users through an approved process; no registration, password reset, refresh, or logout/revocation API exists.
- Confirm role/account seeding and employee-user links before relying on Employee self-service/project visibility.
- Task, notification, and activity-log UI cannot be wired to this backend yet: those domains have schema/entity/repository foundations but no production APIs.
- Agree UX for 404 resource concealment and 409 assignment/duplicate conflicts; do not assume all modules return paged results.
# CPMS Backend Architecture Handoff

**Scope:** Source-inspected architecture of `cpms-backend`; this document describes what is implemented, not the broader product plan. See [API_CONTRACT.md](API_CONTRACT.md), [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md), [FRONTEND_INTEGRATION_GUIDE.md](FRONTEND_INTEGRATION_GUIDE.md), and [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Runtime and project layout

The backend is a Java 21 / Spring Boot 4.1.3 modular monolith, built with Maven. It uses Spring Web MVC, Spring Security, Spring Data JPA/Hibernate, PostgreSQL, Flyway, Bean Validation, JJWT, and Springdoc OpenAPI. The application entry point is `cpms-backend/src/main/java/com/cpms/cpms_backend/CpmsBackendApplication.java`; dependencies and the Failsafe integration-test setup are in `cpms-backend/pom.xml`.

The Spring base package is `com.cpms.cpms_backend`. Domain packages are organized by feature:

| Package | Implemented responsibilities |
| --- | --- |
| `auth` | Login controller/service/DTOs, JWT service/filter, user-details loading, current-user lookup, authentication error advice |
| `user` | `User` entity, `Role` enum, `UserRepository`; there is no user-administration API/service |
| `employee` | Employee profile entity, request/response DTOs, controller, service, repository, employment status |
| `team` | Team and membership entities, DTOs, controller, service, repositories |
| `project` | Project/member/team entities, DTOs, controller, service, repositories, status/priority enums |
| `task` | Task entity/status/priority and task repository only; no task controller/service/DTOs |
| `notification` | Notification entity/resource enum/repository only; no HTTP API/service |
| `activity` | Activity log entity/repository only; no HTTP API/service |
| `api.dto` | Shared `PageResponse<T>` |
| `config`, `exception` | Security, CORS, OpenAPI configuration and reusable API exceptions/error serialization |

Two repository source files are physically under the opposite feature folder from their declared package/type: the file named `task/repository/TeamRepository.java` declares `team.repository.TeamRepository`, and `team/repository/TaskRepository.java` declares `task.repository.TaskRepository`. Spring/Java use their declared packages; the layout is confusing for maintainers and should be normalized in a separate cleanup.

## Layers and dependencies

The implemented request path is controller → service → Spring Data repository/entity, with request/response DTOs at the HTTP boundary. Controllers are deliberately thin. Services carry transactions, business rules, authorization checks, relationship validation, and entity-to-DTO mapping. JPA entities are not directly returned by the management controllers.

| Service/component | Dependencies and responsibility |
| --- | --- |
| `AuthService` | `AuthenticationManager`, `UserRepository`, `JwtService`, configured expiration; authenticates, updates last-login time, issues token and safe response DTO |
| `CustomUserDetailsService` | `UserRepository`; loads normalized email, BCrypt hash, enabled state, and DB-derived `ROLE_*` authority |
| `CurrentUserService` | `UserRepository` plus `SecurityContext`; resolves the active authenticated user for domain services |
| `EmployeeService` | `EmployeeRepository`, `UserRepository`, `CurrentUserService`; employee CRUD-like lifecycle and search |
| `TeamService` | `TeamRepository`, `TeamMemberRepository`, `EmployeeRepository`, `ProjectTeamRepository`, `CurrentUserService`; team lifecycle, history-aware membership, and scoped team membership permissions |
| `ProjectService` | project/member/team repositories, employee/user/team repositories, task repository, `CurrentUserService`; project lifecycle, visibility, ownership, explicit assignments, and task-assignee guard |
| `TaskRepository`, `NotificationRepository`, `ActivityLogRepository` | Persistence query interfaces only; no application service currently owns their business workflows |

Repositories use `JpaRepository`; employee, team, and project repositories also use `JpaSpecificationExecutor` for optional filters. Membership repositories expose current-membership queries and use `@EntityGraph` for member lists where needed. `PageResponse.from(Page, mapper)` maps content and preserves page metadata.

## Data model relationships

The authoritative DDL is Flyway V1–V6; see [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md). The major relationships are:

- A `User` may be linked one-to-one to an `Employee` profile (`employees.user_id` is nullable and unique). Employee profiles can exist without login accounts. Creating an employee does not create a user.
- `Team` ↔ `Employee` is a historical many-to-many through `team_members`; `removed_at` marks an ended membership and a partial unique index allows at most one current row per pair.
- `Project.manager_id` and `Project.created_by` reference `User`; project manager is not an employee project member by implication.
- `Project` ↔ `Employee` is an explicit current-only many-to-many through `project_members`; removal deletes the row after the task guard passes.
- `Project` ↔ `Team` is history-aware through `project_teams`; removal timestamps the assignment. Team assignment does not assign that team's employees to the project.
- `Task` references a project and optionally an employee assignee. PostgreSQL's composite FK `(tasks.project_id, tasks.assignee_id)` → `(project_members.project_id, project_members.employee_id)` enforces project membership for a non-null assignee.
- `Notification` references recipient/optional actor users and has a polymorphic resource ID without a resource FK. `ActivityLog` references an optional actor and optional project; target type/ID are polymorphic.

## Security architecture

`config/SecurityConfig.java` configures stateless sessions, disables CSRF/form login/HTTP Basic, enables CORS, registers a DAO authentication provider with `BCryptPasswordEncoder(12)`, and places `JwtAuthenticationFilter` before `UsernamePasswordAuthenticationFilter`. `AuthenticationManager` authenticates login credentials. `@EnableMethodSecurity` is enabled, but the production management permission rules are principally explicit service-layer checks; there are no production `@PreAuthorize` annotations on these controllers/services.

`POST /api/v1/auth/login`, GET health endpoints, Swagger/OpenAPI resources, and CORS `OPTIONS` requests are public. Other requests require authentication. The filter accepts a Bearer token, verifies/parses it, loads the current user from the database, rejects disabled/missing users, and creates authorities from the database role. Although the JWT carries a role claim, access control does not trust that claim as the source of authority. JWT details and frontend use are in the integration guide.

Resource authorization is implemented in services: employee self-profile reads; project-manager ownership; employee project membership; admin-wide management; and scoped project-manager team membership operations. Some inaccessible resources intentionally resolve as 404 to reduce resource enumeration. Exact access rules are in [API_CONTRACT.md](API_CONTRACT.md).

CORS is configured in `config/CorsConfig.java`. It allows configured origins, `GET/POST/PUT/PATCH/DELETE/OPTIONS`, `Authorization`, `Content-Type`, and `Accept`; it exposes `Authorization` and `Location`, disables credential cookies, and caches preflight for 3600 seconds. A wildcard origin is rejected under the `prod` profile.

## Validation and errors

Request records use Jakarta Bean Validation and controllers use `@Valid`; controllers with query parameter constraints also use `@Validated`. DTO constraints cover required/nonblank values, lengths, email shape, enum presence, and joining-date bounds. Services additionally normalize email/codes, validate uniqueness, check account roles/statuses, project dates and repository URLs, enforce active resources and task assignment constraints. Database CHECK/UNIQUE/FK constraints are the final integrity boundary.

`AuthExceptionHandler` is a package-level `@RestControllerAdvice` applied application-wide. It normalizes authentication errors to 401; validation/body/parameter errors to 400; permission failures to 403; absent/inaccessible resources to 404; data conflicts to 409; and unexpected errors to a generic 500 response. The response shape is `{timestamp, status, error, message, details}`. Filter/entry-point errors use `ApiErrorResponseWriter` to emit the same shape. Unexpected exception logs include request URI and exception class, not the stack trace or request credentials.

## Transactions, configuration, and tests

Management service writes are `@Transactional`; read methods use `readOnly = true` where applicable. JPA is configured with `ddl-auto=validate`, Open Session in View is disabled, SQL logging is off by default, Flyway validates/applies migrations from `classpath:db/migration`, and the default profile is `dev`. Required environment-backed settings include `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`; `JWT_EXPIRATION_MS` defaults to 900000 ms, server port to 8080, and development CORS origin to `http://localhost:4200`. Production requires an explicit `CORS_ALLOWED_ORIGINS`.

Tests are under `cpms-backend/src/test/java`. Unit/service/controller and security tests coexist with Spring Boot/Testcontainers integration classes. `AbstractIntegrationTest` uses PostgreSQL `18.6-alpine`, profile `test`, and `@Testcontainers(disabledWithoutDocker = true)`; it does not point at the local development database. The test-source inventory and known coverage gaps are summarized in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).
# CPMS Backend

CPMS (Company Project Management System) is a Java REST backend organized as a modular monolith. The current implementation includes authentication and JWT security, plus domain persistence modules for users, employees, teams, projects, tasks, notifications, and activity history.

## Technology

- Java 21 and Spring Boot 4.1.3
- Spring Web MVC, Spring Security, Spring Data JPA, and Hibernate
- PostgreSQL 18.6 and Flyway
- JWT (JJWT), Bean Validation, and Springdoc OpenAPI
- JUnit 5, Mockito, and Testcontainers

## Prerequisites

- JDK 21
- Docker Desktop or another Docker-compatible runtime for integration tests
- PostgreSQL 18.6 for running the application locally

## Install and configure

From the backend directory, copy `.env.example` to `.env` and set `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET`. The application imports the optional `.env` file on startup; the file is ignored by Git. Generate a Base64-encoded random key containing at least 32 decoded bytes, for example with `openssl rand -base64 32`.

Create the `cpms_db` database in PostgreSQL if it does not already exist. On application startup, Flyway runs the migrations in `src/main/resources/db/migration/`; Hibernate validates the resulting schema and does not create or update it.

## Run

```powershell
Set-Location D:\CPMS\cpms-backend
Copy-Item .env.example .env
# Edit .env and provide DB_USERNAME, DB_PASSWORD, and JWT_SECRET.
.\mvnw.cmd spring-boot:run
```

By default, the `dev` profile is used. To run with production settings, set `SPRING_PROFILES_ACTIVE=prod` and provide an explicit `CORS_ALLOWED_ORIGINS` value; production has no local CORS-origin fallback.

## Tests

Run unit and MVC-slice tests with:

```powershell
Set-Location D:\CPMS\cpms-backend
.\mvnw.cmd test
```

Run the complete verification, including the `*IntegrationTest` classes with Testcontainers, with:

```powershell
.\mvnw.cmd verify
```

The integration tests use PostgreSQL 18.6 through Testcontainers and never use the local database. Integration tests are skipped when Docker is unavailable; unit and MVC-slice tests remain runnable.

## API URLs

- Swagger UI: `http://localhost:8080/swagger-ui/index.html`
- OpenAPI document: `http://localhost:8080/v3/api-docs`
- Health: `http://localhost:8080/actuator/health`

The port is configurable with `SERVER_PORT`. See [CONFIGURATION.md](CONFIGURATION.md) for all settings and profile behavior.

## Core management modules

All endpoints below are under `/api/v1` and require a valid JWT. Request and response bodies use DTOs; employee, team, project, and membership entities are not returned directly. Paginated endpoints accept `page` (zero-based, default `0`) and `size` (default `20`, maximum `100`) and return `content`, `page`, `size`, `totalElements`, `totalPages`, `first`, and `last`.

### Employees

| Method and path | Behavior |
| --- | --- |
| `POST /employees` | Create an employee profile; does not create a login account. An optional `userId` links an existing employee-role account. |
| `GET /employees/{id}` | Read one profile. Employees may read only their own linked profile. |
| `GET /employees` or `GET /employees/search` | Search/page with `q`, `department`, `designation`, and `status` (`ACTIVE` or `INACTIVE`). |
| `PUT /employees/{id}` | Update profile details. |
| `PATCH /employees/{id}/deactivate` | Deactivate without deleting the profile. |

The request fields are `employeeCode`, `fullName`, `department`, `designation`, `phone`, `joiningDate`, and optional `userId`. Employee code is normalized and unique; email is not an employee-profile field in the current schema. Deactivated employees cannot be added to teams or projects.

### Teams

| Method and path | Behavior |
| --- | --- |
| `POST /teams` | Create a team. |
| `GET /teams/{id}` | Read a team. |
| `GET /teams` or `GET /teams/search` | Search/page with `q` and `active`. |
| `PUT /teams/{id}` | Update team name and description. |
| `PATCH /teams/{id}/deactivate` | Deactivate without deleting it. |
| `POST /teams/{teamId}/members/{employeeId}` | Add an active employee to an active team. |
| `DELETE /teams/{teamId}/members/{employeeId}` | End the current membership and retain its `removed_at` history. |
| `GET /teams/{teamId}/members` | List current team members. |

### Projects and assignments

| Method and path | Behavior |
| --- | --- |
| `POST /projects` | Create a project with an active `PROJECT_MANAGER` user as manager. |
| `GET /projects/{id}` | Read a project subject to ownership or explicit membership. |
| `GET /projects` or `GET /projects/search` | Search/page with `q`, `status`, `priority`, and `managerId`. |
| `PUT /projects/{id}` | Update a project within the caller's ownership scope. |
| `PATCH /projects/{id}/status` | Change status (`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`). |
| `PATCH /projects/{id}/archive` | Archive; archived projects do not accept new assignments. |
| `POST /projects/{projectId}/members/{employeeId}` | Explicitly assign an active employee. |
| `DELETE /projects/{projectId}/members/{employeeId}` | Remove current membership only when no task is assigned to the employee in that project. |
| `GET /projects/{projectId}/members` | List project members visible to the caller. |
| `POST /projects/{projectId}/teams/{teamId}` | Assign an active team without assigning its employees. |
| `DELETE /projects/{projectId}/teams/{teamId}` | End the current project-team assignment and retain its removal timestamp. |
| `GET /projects/{projectId}/teams` | List currently assigned teams visible to the caller. |

Project creation/update fields are `projectCode`, `name`, `description`, `managerId`, optional `status`, `priority` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), `startDate`, `endDate`, and HTTP(S) `repositoryUrl`. The authenticated user is always recorded as creator; clients cannot supply creator identity. A manager or assigned team does not implicitly become a project employee member.

### Authorization and persistence rules

| Role | Employee profiles | Teams | Projects |
| --- | --- | --- | --- |
| `ADMIN` | Full management and read access. | Full management and membership access. | Full management, assignment, and read access. |
| `PROJECT_MANAGER` | Read profiles for project management; no employee administration. | Read teams; manage membership only for teams linked to a non-archived project they own. | Create/manage owned projects and their explicit assignments; other managers' project resources return `404`. |
| `EMPLOYEE` | Read only their own linked profile. | Read active team information; cannot manage teams or memberships. | Read only projects where their linked employee profile has an explicit current membership. |

Unauthorized operations return `403`; inaccessible employee/project resources are concealed with `404`. Authentication is required for all these endpoints. V2–V5 already define the required tables, unique constraints, historical team memberships, and project assignment relationships, so this batch adds no migration and leaves V1–V6 unchanged. `project_members` remains current-only, and the composite task assignee foreign key to `(project_id, employee_id)` is preserved; removing a member with assigned tasks is rejected.

Swagger UI at `/swagger-ui/index.html` documents these DTOs, endpoints, and the `bearerAuth` requirement. Run `.\mvnw.cmd test` for unit/MVC tests or `.\mvnw.cmd verify` with Docker available to execute the PostgreSQL 18.6 Testcontainers integration tests.

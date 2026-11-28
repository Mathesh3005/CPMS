# CPMS Backend API Endpoints

All routes below are under `/api/v1`. Unless marked public, requests require `Authorization: Bearer <access-token>`.

## Auth
- `POST /auth/login` – authenticate and issue access token.

## Employees
- `GET /employees` – search/list employees (role-scoped).
- `GET /employees/{id}` – employee details.
- `POST /employees` – create employee (admin).
- `PUT /employees/{id}` – update employee (admin).
- `PATCH /employees/{id}/deactivate` – deactivate employee (admin).

## Teams
- `GET /teams` – list teams.
- `GET /teams/{id}` – team details.
- `GET /teams/{id}/members` – authorized roster.
- `POST /teams` – create team (admin).
- `PUT /teams/{id}` – update team (admin).
- Team membership endpoints are defined by `TeamController`.

## Projects
- `GET /projects` – paginated/search projects.
- `POST /projects` – create project.
- `GET /projects/{id}` – project details.
- `PUT /projects/{id}` – update project.
- `PATCH /projects/{id}/status` – update project status.
- `PATCH /projects/{id}/archive` – archive project.
- Project member/team routes are defined by `ProjectController`.
- `GET /projects/{projectId}/activity` – authorized project activity feed.

## Tasks
- Task create/read/search/update/status/priority/assign/unassign routes are defined by `TaskController`.

## Notifications
- `GET /notifications?unreadOnly=false&page=0&size=20`
- `GET /notifications/unread-count`
- `PATCH /notifications/{id}/read`
- `PATCH /notifications/read-all`

Consult Swagger UI in a local development profile for exact request/response schemas. Production Swagger exposure must be explicitly configured.

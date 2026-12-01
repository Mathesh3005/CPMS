# CPMS Database Design
## Company Project Management System â€” Version 1.0

**Status:** Proposed baseline â€” technical review required
**Database:** PostgreSQL 18 | **Migrations:** Flyway
**Architecture:** Spring Boot modular monolith, Java 21 | **API:** REST `/api/v1`

> This design is based on the CPMS PRD, TRD, SRS v1.0 draft, implementation plan, testing strategy, deployment plan, and accepted architecture decisions. It is a design document, not an applied migration. Existing V1 is a no-op migration already applied to `cpms_db`; do not edit it.

## 1. Design principles
- Keep authentication identity separate from employee profile data.
- Use relational constraints for integrity and service-layer checks for business authorization.
- Preserve history; prefer deactivation/archive over destructive deletion.
- Keep project progress derived from task records.
- Use UUID primary keys and `TIMESTAMPTZ` timestamps stored in UTC.
- Do not add microservices or complex GitHub integration to the MVP.

## 2. Accepted architecture decisions

| ADR | Accepted decision | Design consequence |
|---|---|---|
| 001 | Users and Employees are separate; employee can exist without login; 0..1 link both ways. | Nullable unique `employees.user_id` FK to `users.id`. |
| 002 | Employee can belong to multiple teams. | `team_members` join table. |
| 003 | One Project Manager per project; manager may own many projects. | Required `projects.manager_id` FK to `users.id`. |
| 004 | Employees can work on multiple projects; projects have multiple employees. | `project_members` join table. |
| 005 | One employee maximum per task. | One `tasks.assignee_id`. |
| 006 | Tasks can be unassigned initially. | Nullable `tasks.assignee_id`. |

**Additional rule adopted in this design:** task assignee must be an active member of that task's project. Enforce this in the service and, where the current-membership schema permits, with a composite FK.

## 3. ER relationships
- `users` 1 â€” 0..1 `employees`
- `teams` M â€” N `employees` through `team_members`
- `projects` M â€” N `employees` through `project_members`
- `users` 1 â€” N `projects` through `manager_id`
- `projects` 1 â€” N `tasks`
- `employees` 1 â€” N `tasks` as nullable assignee
- `users` 1 â€” N `notifications` as recipient
- `users` 1 â€” N `activity_logs` as actor
- `projects` 1 â€” N `activity_logs` as project scope

Project manager authority is distinct from employee project membership. A manager is not automatically made an employee or project member.

## 4. Proposed tables

### 4.1 `users`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| email | VARCHAR(254) | NOT NULL, UNIQUE; normalize lowercase |
| password_hash | VARCHAR(255) | NOT NULL; encoded password only |
| role | VARCHAR(30) | NOT NULL; ADMIN / PROJECT_MANAGER / EMPLOYEE |
| is_active | BOOLEAN | NOT NULL DEFAULT TRUE |
| last_login_at | TIMESTAMPTZ | NULL |
| created_at, updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Never return `password_hash` in API DTOs.

### 4.2 `employees`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | NULL, UNIQUE, FK â†’ users.id |
| employee_code | VARCHAR(40) | NOT NULL, UNIQUE |
| full_name | VARCHAR(160) | NOT NULL |
| department | VARCHAR(120) | NULL |
| designation | VARCHAR(120) | NULL |
| phone | VARCHAR(30) | NULL |
| joining_date | DATE | NULL |
| employment_status | VARCHAR(20) | NOT NULL DEFAULT ACTIVE; ACTIVE / INACTIVE |
| created_at, updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Employment status and login account status are independent. Employee creation does not automatically create a login. Linking an account is an explicit Admin action and must check that neither side is already linked.

### 4.3 `teams`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(120) | NOT NULL, UNIQUE |
| description | TEXT | NULL |
| is_active | BOOLEAN | NOT NULL DEFAULT TRUE |
| created_at, updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Team lead is excluded from v1 because the PRD marks it Should and eligibility/history rules are unresolved.

### 4.4 `team_members`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| team_id | UUID | NOT NULL, FK â†’ teams.id |
| employee_id | UUID | NOT NULL, FK â†’ employees.id |
| joined_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |
| removed_at | TIMESTAMPTZ | NULL |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Use a partial unique index on `(team_id, employee_id) WHERE removed_at IS NULL`. Re-adding a former member creates a new membership row. Inactive employees cannot be newly added. Removing membership never deletes the employee.

### 4.5 `projects`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| project_code | VARCHAR(40) | NOT NULL, UNIQUE |
| name | VARCHAR(180) | NOT NULL |
| description | TEXT | NULL |
| manager_id | UUID | NOT NULL, FK â†’ users.id |
| status | VARCHAR(20) | NOT NULL DEFAULT PLANNING |
| priority | VARCHAR(20) | NOT NULL DEFAULT MEDIUM |
| start_date, end_date | DATE | NULL; end_date >= start_date when both set |
| repository_url | TEXT | NULL; MVP basic link |
| archived_at | TIMESTAMPTZ | NULL |
| created_by | UUID | NOT NULL, FK â†’ users.id |
| created_at, updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Project statuses: `PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`. Project priorities: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`. Validate that manager is active and has role `PROJECT_MANAGER` in the service layer. Manager is required at creation. Repository URL remains a project field for MVP; separate repository entity is deferred.

### 4.6 `project_teams`
Supports the PRD's project/team association without conflating it with employee project membership.

| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| project_id | UUID | NOT NULL, FK â†’ projects.id |
| team_id | UUID | NOT NULL, FK â†’ teams.id |
| assigned_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |
| removed_at | TIMESTAMPTZ | NULL |

Use a partial unique index on `(project_id, team_id) WHERE removed_at IS NULL`. Attaching a team does not silently grant project membership or task access. Any bulk-add of team employees to project membership must be explicit and transactional.

### 4.7 `project_members`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| project_id | UUID | NOT NULL, FK â†’ projects.id |
| employee_id | UUID | NOT NULL, FK â†’ employees.id |
| assigned_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |
| created_by | UUID | NOT NULL, FK â†’ users.id |

Use `UNIQUE(project_id, employee_id)` for current membership. Only active employees may be added. Removing a member does not delete the employee/project or task history. Record membership removal in `activity_logs`. A separate `project_membership_history` table can be added later if interval history becomes a requirement.

### 4.8 `tasks`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| project_id | UUID | NOT NULL, FK â†’ projects.id |
| title | VARCHAR(200) | NOT NULL |
| description | TEXT | NULL |
| assignee_id | UUID | NULL, FK â†’ employees.id; see same-project rule |
| status | VARCHAR(20) | NOT NULL DEFAULT TODO |
| priority | VARCHAR(20) | NOT NULL DEFAULT MEDIUM |
| start_date, due_date | DATE | NULL; due_date >= start_date when both set |
| completed_at | TIMESTAMPTZ | NULL |
| created_by | UUID | NOT NULL, FK â†’ users.id |
| created_at, updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Task statuses: `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `COMPLETED`. Task priorities: `LOW`, `MEDIUM`, `HIGH`, `URGENT`. A task has zero or one assignee. Assignee must be active and a current member of the same project. Recommended composite FK: `(project_id, assignee_id)` â†’ `project_members(project_id, employee_id)`; this is possible because `project_members` uses a normal unique key for current membership. On member removal, reassign or unassign their tasks in the same transaction first. Project progress is computed as completed-task count / total-task count; zero tasks = 0%. Do not store an editable progress percentage.

### 4.9 `notifications`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| recipient_user_id | UUID | NOT NULL, FK â†’ users.id |
| actor_user_id | UUID | NULL, FK â†’ users.id |
| type | VARCHAR(50) | NOT NULL |
| title | VARCHAR(180) | NOT NULL |
| message | TEXT | NOT NULL |
| resource_type | VARCHAR(40) | NULL; PROJECT / TASK |
| resource_id | UUID | NULL; polymorphic ID, application-validated |
| is_read | BOOLEAN | NOT NULL DEFAULT FALSE |
| read_at | TIMESTAMPTZ | NULL |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Examples of type: `TASK_ASSIGNED`, `TASK_DUE_SOON`, `TASK_OVERDUE`, `PROJECT_UPDATED`. Users can access only their own notifications. Keep `is_read` and `read_at` consistent. Email/SMS delivery and retention schedule remain out of MVP/TBD.

### 4.10 `activity_logs`
| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| actor_user_id | UUID | NULL, FK â†’ users.id; null for system event |
| action | VARCHAR(60) | NOT NULL |
| target_type | VARCHAR(40) | NOT NULL |
| target_id | UUID | NOT NULL; polymorphic target |
| project_id | UUID | NULL, FK â†’ projects.id |
| old_values | JSONB | NULL; omit secrets |
| new_values | JSONB | NULL; omit secrets |
| metadata | JSONB | NOT NULL DEFAULT '{}' |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Write activity in the same transaction as the business change. Treat logs as append-only. `target_type/target_id` is polymorphic and therefore validated in service logic; `project_id` supports normal project-scoped querying.

### 4.11 `refresh_tokens` â€” conditional
Only add if refresh-token authentication is selected; the SRS leaves token lifecycle unresolved.

| Column | Type | Constraints / meaning |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | NOT NULL, FK â†’ users.id |
| token_hash | VARCHAR(255) | NOT NULL, UNIQUE; never store raw token |
| expires_at | TIMESTAMPTZ | NOT NULL |
| revoked_at | TIMESTAMPTZ | NULL |
| replaced_by_token_id | UUID | NULL, self-FK |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() |

If adopted, use rotation, one-time use, revocation, and reuse detection. Decide access-token expiry, refresh, logout, and revocation before implementing authentication.

## 5. Index plan

| Table | Recommended indexes |
|---|---|
| users | unique normalized email; `(role, is_active)` |
| employees | unique employee_code; unique user_id; `(employment_status, full_name)` |
| team_members | unique active `(team_id, employee_id)`; `(employee_id)` |
| projects | unique project_code; `(manager_id, status)`; `(status, priority)`; `(archived_at)` |
| project_teams | unique active `(project_id, team_id)`; `(team_id)` |
| project_members | unique `(project_id, employee_id)`; `(employee_id, project_id)` |
| tasks | `(project_id, status)`; `(assignee_id, status)`; `(due_date, status)`; `(project_id, due_date)` |
| notifications | `(recipient_user_id, is_read, created_at DESC)` |
| activity_logs | `(project_id, created_at DESC)`; `(target_type, target_id, created_at DESC)`; `(actor_user_id, created_at DESC)` |
| refresh_tokens | unique token_hash; `(user_id, expires_at)` |

Add or remove indexes based on query plans and measured workload; avoid indexing every column.

## 6. Lifecycle and deletion policy â€” recommended MVP default
- Users: deactivate, do not physically delete referenced accounts.
- Employees: set `employment_status = INACTIVE`.
- Teams: set `is_active = false`.
- Projects: archive using `archived_at`; archived projects become read-only except authorized restore/admin operations.
- Tasks: retain; do not hard-delete through normal UI.
- Memberships: remove membership and record activity; preserve employee/project/task records.
- Notifications: retention policy TBD; no cascade deletion on user deactivation.
- Activity logs: append-only; retention period TBD.
- Business FKs default to RESTRICT/NO ACTION; CASCADE only for explicitly safe dependent data.

This is a conservative engineering recommendation, not an approved legal retention schedule.

## 7. Constraint vs service-layer enforcement

**Database constraints:** PK/FK, unique identifiers, enum CHECK constraints, date checks, one-to-one user/employee link, unique memberships, same-project assignee FK, notification read-state consistency.

**Transactional service logic:** manager role/active validation, employee active validation, task membership validation, membership removal with task reassignment, resource-level authorization, status transition matrix, employee-editable task fields, activity event insertion.

Frontend guards are UX only. Never trust client-supplied roles or IDs for authorization.

## 8. Due dates, progress, dashboards
- Use `DATE` for task/project deadlines if they are calendar dates. If hour/minute precision is needed, change to `TIMESTAMPTZ` before implementation.
- Overdue: `due_date < current_date` and status is not COMPLETED.
- Due-soon: configurable window; exact interval remains TBD.
- Progress: completed tasks / all tasks Ã— 100; no tasks = 0%.
- Manager dashboard scope: projects where `manager_id` equals authenticated user, plus explicitly authorized Admin scope.
- Employee dashboard scope: assigned tasks and active project memberships.
- Do not denormalize counters or progress until query performance demonstrates a need.

## 9. Flyway migration plan
Current `V1__initial_schema.sql` contains `SELECT 1;` and has already been applied. Never edit or rename V1.

Proposed migration sequence:
1. `V2__create_identity_and_employee_tables.sql`
2. `V3__create_teams_and_memberships.sql`
3. `V4__create_projects_and_project_memberships.sql`
4. `V5__create_tasks_and_assignment_constraints.sql`
5. `V6__create_notifications_and_activity_logs.sql`
6. `V7__create_refresh_tokens.sql` only if refresh-token strategy is approved.

Each migration must be reviewed, forward-only, deterministic, and tested against a clean disposable PostgreSQL database. Do not manually change production schema.

## 10. Required database/integration tests
1. Email normalization and uniqueness.
2. Employee can exist without login.
3. User/employee link is one-to-one and nullable.
4. Duplicate team membership rejected; employee can join multiple teams.
5. Duplicate project membership rejected; employee can join multiple projects.
6. Project requires one active Project Manager role.
7. Task can be unassigned.
8. Non-member/inactive employee task assignment rejected.
9. Member removal with assigned tasks requires reassignment/unassignment.
10. Invalid statuses, priorities, and date ranges rejected.
11. Project progress correct, including zero tasks.
12. Notification recipient isolation.
13. Activity written atomically with business changes.
14. Archive/deactivation preserves referential integrity.
15. All Flyway migrations run from an empty PostgreSQL database.
16. Pagination/filter queries are stable and authorization-scoped.
17. Cross-project ID manipulation cannot expose or mutate records.

## 11. Deferred decisions (do not silently assume)
- Account provisioning: Admin-created account vs invitation; self-registration not assumed.
- JWT access expiry, refresh-token use, rotation, logout, revocation.
- Exact role/permission matrix and employee-editable task fields.
- Team lead eligibility and lifecycle.
- Whether attaching a team should offer bulk project membership.
- Project/task status transition matrix and reopening rules.
- Due-soon interval and notification scheduler.
- Notification/activity retention.
- Reports/CSV export.
- GitHub integration beyond storing a repository URL.
- Hosting, backups, RPO/RTO, production workload.
- Calendar-date vs time-of-day deadlines.

## 12. Implementation gate
Recommended MVP tables: `users`, `employees`, `teams`, `team_members`, `projects`, `project_teams`, `project_members`, `tasks`, `notifications`, `activity_logs`. Add `refresh_tokens` only if the authentication strategy requires it.

Next engineering step: review this design, draw the ERD, then implement reviewed Flyway migrations. This document does not mean these tables already exist in PostgreSQL.

# CPMS Database Schema Handoff

**Source of truth:** `cpms-backend/src/main/resources/db/migration/V1__initial_schema.sql` through `V6__create_notifications_and_activity_logs.sql`; entity mappings are under `cpms-backend/src/main/java/com/cpms/cpms_backend/**/entity`. No V7 migration exists. Application configuration uses PostgreSQL and Hibernate `ddl-auto=validate`; migrations are not generated from JPA.

## Flyway history

| Version | Migration | Effect |
| --- | --- | --- |
| V1 | `V1__initial_schema.sql` | No schema objects; contains only `SELECT 1`. |
| V2 | `V2__create_identity_and_employee_tables.sql` | Creates `users` and `employees`, indexes and checks. |
| V3 | `V3__create_teams_and_memberships.sql` | Creates `teams`, historical `team_members`, current-membership partial indexes. |
| V4 | `V4__create_projects_and_project_memberships.sql` | Creates `projects`, history-aware `project_teams`, current-only `project_members`, indexes and checks. |
| V5 | `V5__create_tasks_and_assignment_constraints.sql` | Creates `tasks`, including composite FK requiring any non-null assignee to be a member of that same project. |
| V6 | `V6__create_notifications_and_activity_logs.sql` | Creates `notifications` and `activity_logs` plus supporting checks/indexes. |

V1–V6 are existing migrations and must remain immutable. The migration files define application tables; database name/credentials are external configuration. `.env.example` uses `jdbc:postgresql://localhost:5432/cpms_db` as the local example.

## Tables and columns

Types below are PostgreSQL DDL types. `NULL` means nullable; defaults/constraints are noted. All IDs are `UUID PRIMARY KEY DEFAULT gen_random_uuid()` unless otherwise stated. Timestamps are `TIMESTAMPTZ` (Instant in Java); dates are `DATE` (LocalDate in Java).

### `users` (V2)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Login identity |
| `email` | VARCHAR(254) | NOT NULL | Normalized lowercase account email |
| `password_hash` | VARCHAR(255) | NOT NULL | BCrypt hash; never returned by API |
| `role` | VARCHAR(30) | NOT NULL | `ADMIN`, `PROJECT_MANAGER`, `EMPLOYEE` |
| `is_active` | BOOLEAN | NOT NULL DEFAULT TRUE | Authentication enablement |
| `last_login_at` | TIMESTAMPTZ | NULL | Successful login timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Creation time |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Last update time |

Constraints: `ck_users_role` limits role values; `ck_users_email_lower` requires `email = lower(email)`; unique index `ux_users_email_lower` on `lower(email)`; index `ix_users_role_active` on `(role, is_active)`.

### `employees` (V2)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Employee profile ID |
| `user_id` | UUID | NULL, UNIQUE FK → `users.id` ON DELETE RESTRICT | Optional one-to-one login link |
| `employee_code` | VARCHAR(40) | NOT NULL UNIQUE | Business code |
| `full_name` | VARCHAR(160) | NOT NULL | Display name |
| `department` | VARCHAR(120) | NULL | Department |
| `designation` | VARCHAR(120) | NULL | Job designation |
| `phone` | VARCHAR(30) | NULL | Contact phone |
| `joining_date` | DATE | NULL | Employment start date |
| `employment_status` | VARCHAR(20) | NOT NULL DEFAULT `ACTIVE` | `ACTIVE` / `INACTIVE` |
| `created_at`, `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Audit timestamps |

Constraints: `ck_employees_status`, nonblank checks for name/code; unique employee code and unique linked user; index `ix_employees_status_name` on `(employment_status, full_name)`. There is no employee email column.

### `teams` (V3)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Team ID |
| `name` | VARCHAR(120) | NOT NULL UNIQUE | Team name |
| `description` | TEXT | NULL | Description |
| `is_active` | BOOLEAN | NOT NULL DEFAULT TRUE | Team active state |
| `created_at`, `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Audit timestamps |

Constraint: `ck_teams_name_nonblank`. Unique name is backed by PostgreSQL's unique constraint/index. No additional explicit index is defined.

### `team_members` (V3)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Membership row |
| `team_id` | UUID | NOT NULL FK → `teams.id` ON DELETE RESTRICT | Team |
| `employee_id` | UUID | NOT NULL FK → `employees.id` ON DELETE RESTRICT | Employee |
| `joined_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Start of membership |
| `removed_at` | TIMESTAMPTZ | NULL | End; null means current |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Row creation |

Constraint `ck_team_members_dates`: removed time must be null or not earlier than joined time. Partial unique index `ux_team_members_current` on `(team_id, employee_id) WHERE removed_at IS NULL`; partial lookup indexes `ix_team_members_employee_current` `(employee_id, team_id)` and `ix_team_members_team_current` `(team_id, employee_id)`, both current-only.

### `projects` (V4)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Project ID |
| `project_code` | VARCHAR(40) | NOT NULL UNIQUE | Normalized project code |
| `name` | VARCHAR(180) | NOT NULL | Project name |
| `description` | TEXT | NULL | Description |
| `manager_id` | UUID | NOT NULL FK → `users.id` ON DELETE RESTRICT | Project manager login |
| `status` | VARCHAR(20) | NOT NULL DEFAULT `PLANNING` | `PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED` |
| `priority` | VARCHAR(20) | NOT NULL DEFAULT `MEDIUM` | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| `start_date`, `end_date` | DATE | NULL | Project dates |
| `repository_url` | TEXT | NULL | Optional repository URL |
| `archived_at` | TIMESTAMPTZ | NULL | Archive marker |
| `created_by` | UUID | NOT NULL FK → `users.id` ON DELETE RESTRICT | Authenticated creator |
| `created_at`, `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Audit timestamps |

Checks: status/priority enumerations, `end_date >= start_date` when both exist, nonblank name/code. Indexes: `ix_projects_manager_status` `(manager_id, status)`, `ix_projects_status_priority` `(status, priority)`, `ix_projects_archived_at` `(archived_at)`.

### `project_teams` (V4)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Link row |
| `project_id` | UUID | NOT NULL FK → `projects.id` ON DELETE RESTRICT | Project |
| `team_id` | UUID | NOT NULL FK → `teams.id` ON DELETE RESTRICT | Team |
| `assigned_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Assignment start |
| `removed_at` | TIMESTAMPTZ | NULL | Assignment end; null is current |

Check `ck_project_teams_dates`; partial unique index `ux_project_teams_current` on `(project_id, team_id) WHERE removed_at IS NULL`; partial index `ix_project_teams_team_current` on `(team_id, project_id) WHERE removed_at IS NULL`.

### `project_members` (V4)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Membership row |
| `project_id` | UUID | NOT NULL FK → `projects.id` ON DELETE RESTRICT | Project |
| `employee_id` | UUID | NOT NULL FK → `employees.id` ON DELETE RESTRICT | Employee |
| `assigned_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Assignment time |
| `created_by` | UUID | NOT NULL FK → `users.id` ON DELETE RESTRICT | Assigning user |

Unique constraint `uq_project_members_project_employee` on `(project_id, employee_id)`; indexes `ix_project_members_employee_project` `(employee_id, project_id)` and `ix_project_members_project_employee` `(project_id, employee_id)`. This is current-only: there is no `removed_at`; application removal physically deletes the row.

### `tasks` (V5)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Task ID |
| `project_id` | UUID | NOT NULL FK → `projects.id` ON DELETE RESTRICT | Parent project |
| `title` | VARCHAR(200) | NOT NULL | Task title |
| `description` | TEXT | NULL | Description |
| `assignee_id` | UUID | NULL | Employee UUID, constrained by composite FK below |
| `status` | VARCHAR(20) | NOT NULL DEFAULT `TODO` | `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `COMPLETED` |
| `priority` | VARCHAR(20) | NOT NULL DEFAULT `MEDIUM` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `start_date`, `due_date` | DATE | NULL | Task dates |
| `completed_at` | TIMESTAMPTZ | NULL | Completion time |
| `created_by` | UUID | NOT NULL FK → `users.id` ON DELETE RESTRICT | Creator |
| `created_at`, `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Audit timestamps |

Checks: status and priority enumerations, due date not before start date when both exist, nonblank title. Composite FK `fk_tasks_assignee_project_member` on `(project_id, assignee_id)` references `(project_members.project_id, project_members.employee_id)` with `ON DELETE RESTRICT`; PostgreSQL permits the nullable assignee to be null, while a non-null assignee must belong to that project. Indexes: `ix_tasks_project_status`, `ix_tasks_assignee_status`, `ix_tasks_due_status`, `ix_tasks_project_due` on their same-named column tuples from V5.

### `notifications` (V6)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Notification ID |
| `recipient_user_id` | UUID | NOT NULL FK → `users.id` ON DELETE RESTRICT | Recipient |
| `actor_user_id` | UUID | NULL FK → `users.id` ON DELETE SET NULL | Optional actor |
| `type` | VARCHAR(50) | NOT NULL | Application event type |
| `title` | VARCHAR(180) | NOT NULL | Display title |
| `message` | TEXT | NOT NULL | Display message |
| `resource_type` | VARCHAR(40) | NULL | `PROJECT`, `TASK`, `EMPLOYEE`, `TEAM` |
| `resource_id` | UUID | NULL | Polymorphic resource ID; no FK |
| `is_read` | BOOLEAN | NOT NULL DEFAULT FALSE | Read state |
| `read_at` | TIMESTAMPTZ | NULL | Read time |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Creation time |

Checks enforce consistent read/read-at state and allowed resource types. Index `ix_notifications_recipient_read_created` on `(recipient_user_id, is_read, created_at DESC)`.

### `activity_logs` (V6)

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | PK, generated | Log row ID |
| `actor_user_id` | UUID | NULL FK → `users.id` ON DELETE SET NULL | Actor, retained if user removed |
| `action` | VARCHAR(60) | NOT NULL | Action name |
| `target_type` | VARCHAR(40) | NOT NULL | `PROJECT`, `TASK`, `EMPLOYEE`, `TEAM`, `USER`, `PROJECT_MEMBER`, `TEAM_MEMBER` |
| `target_id` | UUID | NOT NULL | Polymorphic target; no FK |
| `project_id` | UUID | NULL FK → `projects.id` ON DELETE RESTRICT | Optional project context |
| `old_values`, `new_values` | JSONB | NULL | Change snapshots |
| `metadata` | JSONB | NOT NULL DEFAULT `'{}'::jsonb` | Extra structured data |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT CURRENT_TIMESTAMP | Event time |

Check `ck_activity_target_type`; indexes `ix_activity_project_created` `(project_id, created_at DESC)`, `ix_activity_target_created` `(target_type, target_id, created_at DESC)`, `ix_activity_actor_created` `(actor_user_id, created_at DESC)`. V6 comments recommend INSERT/SELECT-only privileges for the app DB role, but the migration itself does not issue a `GRANT`.

## Relationship summary

```text
users 1 ── 0..1 employees
users 1 ── * projects (manager_id and created_by)
users 1 ── * project_members (created_by)
teams * ── * employees via team_members (history via removed_at)
projects * ── * teams via project_teams (history via removed_at)
projects * ── * employees via project_members (current-only)
projects 1 ── * tasks
(project_id, assignee_id) tasks ── project_members(project_id, employee_id)
users 1 ── * notifications as recipient; optional actor
users 1 ── * activity_logs as optional actor; projects 1 ── * activity_logs
```

The ER structure does not imply automatic relationships beyond explicit FK/association rows. In particular, assigning a team does not create project members, and manager assignment does not create a project member.

## ORM mapping notes

Entities map to the tables above with string enums and UUID IDs. `User` normalizes email in entity lifecycle/setter code. `Employee.user` is lazy one-to-one; project/team membership references are lazy many-to-one. `Task.assigneeId` is deliberately a raw UUID in the entity; database composite FK enforces project membership. `ActivityLog` maps JSONB with Hibernate JSON typing. `spring.jpa.open-in-view=false` and `ddl-auto=validate` are configured; schema changes require a new migration followed by Hibernate/schema integration verification.
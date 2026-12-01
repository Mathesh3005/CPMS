# Product Requirements Document (PRD)
## Company Project Management System (CPMS)

## 1. Product Overview
Company Project Management System (CPMS) is an internal company workspace for managing employees, teams, projects, tasks, ownership, deadlines, progress, and activity. It replaces fragmented spreadsheet and messaging-based tracking with a centralized, permission-aware workflow.

## 2. Problem Statement
Companies often lack one reliable view of project ownership, task progress, deadlines, workload, and delays. Fragmented tracking leads to missed deadlines, unclear responsibilities, and poor visibility.

## 3. Product Goals
- Centralize project, team, employee, and task information.
- Clarify ownership, priorities, statuses, and deadlines.
- Help managers monitor execution and overdue work.
- Give employees a focused view of their assignments.
- Maintain an auditable activity history.
- Provide dashboards based on persisted data, not hardcoded metrics.

## 4. Target Users & Roles
- **ADMIN:** Manages users, teams, roles, projects, and system-wide views.
- **PROJECT_MANAGER:** Manages authorized projects, memberships, tasks, assignments, deadlines, and progress.
- **EMPLOYEE:** Views authorized projects and assigned tasks; updates permitted task fields/status.

Authorization must include resource-level checks, not only role checks.

## 5. MVP Functional Scope
- Authentication and user management
- Employee management
- Team management and membership
- Project creation, management, manager assignment
- Task creation, assignment, priorities, deadlines, and status
- Project progress calculated from tasks
- Due-soon and overdue indicators
- Activity history
- Server-side search, filtering, and pagination
- In-app notifications
- Role-specific dashboards
- Basic project repository URL linking

## 6. Core Workflow
Admin creates employees and teams → Admin or authorized manager creates project and assigns manager/team → Manager creates and assigns tasks with priorities/deadlines → Employee views and updates permitted task status → Dashboard and progress reflect database changes → Activity history records important events.

## 7. Initial Statuses & Priorities
### Task statuses
`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `COMPLETED`

### Project statuses
`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`

### Priorities
- Task: `LOW`, `MEDIUM`, `HIGH`, `URGENT`
- Project: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`

Status transition rules and role permissions must be defined during design.

## 8. Progress Definition
Initial progress = completed task count / total task count. Define zero-task behavior (recommended: 0%). Progress must never be hardcoded.

## 9. Non-Goals for Initial Release
- Microservices
- Chat or video conferencing
- Payroll, attendance, or full HR management
- Native mobile application
- AI automation
- Complex GitHub OAuth/webhook integration
- Advanced analytics infrastructure

## 10. UX Requirements
- Responsive UI
- Consistent design system
- Role-appropriate navigation
- Accessible form controls
- Loading, empty, and error states
- Confirmation for destructive operations
- Clear validation
- Server-side pagination
- No fake dashboard metrics

## 11. Acceptance Criteria
- Authentication and authorization work.
- Employee, team, project, and task data persists.
- Managers can only access authorized resources.
- Employees can only access/update permitted assignments.
- Progress is computed from persisted task data.
- Activity logs record key changes.
- Search, filtering, and pagination work server-side.
- Critical workflows pass automated tests.
- Setup is reproducible from documented instructions.

## 12. Open Decisions
- Account registration model
- Soft-delete/archive policy
- Manager/team/project membership rules
- Employee task creation permissions
- Notification scheduling
- Status transition rules
- Reports/export scope
- Hosting provider
- GitHub API scope

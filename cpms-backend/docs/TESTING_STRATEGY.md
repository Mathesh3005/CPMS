# Testing Strategy
## Company Project Management System (CPMS)

## 1. Objectives
Verify correctness, security boundaries, data integrity, workflow integration, reliability, and deployability. Tests provide evidence—not just a coverage percentage.

## 2. Test Levels
- Unit: isolated business rules/services.
- Repository: query and persistence behavior.
- API: controller contracts, validation, response codes, authorization.
- Integration: Spring context and disposable PostgreSQL/Testcontainers.
- Frontend: components, forms, services, guards.
- End-to-end: critical user workflows.

## 3. Authentication
Test valid/invalid login, unknown user, disabled account, malformed/expired token, unauthenticated protected endpoints, and token lifecycle/logout behavior.

## 4. Authorization
Test role boundaries, manager project scope, employee task scope, cross-project/user ID manipulation, and unauthorized update/delete attempts.

## 5. Employees & Teams
Required-field validation, unique email, create/update/deactivate, search/filter/page, duplicate membership, member removal, team lead validation, and permission checks.

## 6. Projects
CRUD/archive policy, manager/team assignment, date validation, status/priority validation, and project access restrictions.

## 7. Tasks
CRUD, assignment, invalid project/assignee, status transitions, deadline handling, overdue logic, allowed/forbidden updates.

## 8. Progress & Activity
Verify task count calculations, completed ratio, zero-task behavior, progress changes after task updates, and activity actor/event/target data.

## 9. Notifications
Recipient ownership, read/unread behavior, triggering events, and protection against viewing another user's notifications.

## 10. Search, Pagination & Dashboards
Filter combinations, sorting, page boundaries, empty results, stable ordering, and dashboard metrics reconciled with fixture data.

## 11. Security Validation
IDOR/resource authorization, privilege escalation, invalid tokens, sensitive response fields, validation bypass, injection attempts, mass assignment, CORS, leaked secrets, unsafe destructive actions, and error leakage.

## 12. Test Data
Use deterministic fixtures/builders, isolated databases, disposable containers, and no production data. Mock external GitHub API calls or isolate optional integration tests.

## 13. CI Checks
Backend Maven tests; frontend lint/typecheck/tests/build; migration validation; container build checks when configured. Required checks must fail on failure.

## 14. Critical Acceptance Workflow
Admin creates employee/team → Manager creates project/task and assigns employee → Employee views and updates task → Activity records change → Dashboard/progress updates → Unauthorized access is blocked.

## 15. Severity & Release Gate
- **Critical:** data exposure, privilege escalation, corruption, release blocker.
- **High:** core workflow or security boundary broken.
- **Medium:** partial issue with workaround.
- **Low:** minor UX/cosmetic.
Release gate: no open Critical/High defects in release scope; remaining issues documented and explicitly accepted.

## 16. Evidence
Record test ID, scenario, preconditions, steps, expected/actual, pass/fail, environment, defect link. Summarize by module and attach execution evidence.

## 17. Quality Gates
Design review → API/validation tests → permission tests → core integration workflow → regression suite → deployment smoke tests.

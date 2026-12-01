# Implementation Plan
## Company Project Management System (CPMS)

## Execution Model
Milestone-driven, not date-driven. A milestone is complete only when its deliverables and exit criteria are met. Each task follows: clarify → design → implement → test → review → integrate → document → commit.

## M0 — Product Discovery
**Tasks:** Map users/workflows; define MVP and non-goals; capture requirements, business rules, permissions, edge cases, acceptance criteria, risks.
**Deliverables:** PRD, scope, role/permission matrix, decision log.
**Exit:** Requirements reviewed and scope stable.

## M1 — UX & Architecture
**Tasks:** Screen map/wireframes/design system; architecture; API conventions; domain model; ERD; error/pagination conventions.
**Deliverables:** UX artifacts, TRD, ERD, API outline.
**Exit:** Architecture and data model reviewed.

## M2 — Foundation
**Tasks:** Git conventions; initialize Angular/Spring Boot; PostgreSQL; Flyway; config; logging; Swagger; CI checks.
**Deliverables:** Reproducible local setup and migrations.
**Exit:** Clean clone runs as documented.

## M3 — Identity & Access
**Tasks:** User model, password hashing, login, JWT, current-user endpoint, security configuration, role/resource checks, login UI.
**Tests:** Invalid credentials, expiry, role/resource denial.
**Exit:** Security verified through API tests.

## M4 — Employees & Teams
**Tasks:** Employee CRUD/status; search/filter/page; teams; membership; team lead rules.
**Exit:** Admin workflows validated and persisted.

## M5 — Projects
**Tasks:** Project CRUD; manager/team/member assignment; status/priority/date validation; list/detail UI; filters.
**Exit:** Project permissions and workflows pass.

## M6 — Tasks
**Tasks:** Task CRUD; project association; assignee; priority; deadline; status transitions; employee task view.
**Exit:** Manager assigns task; employee updates permitted status.

## M7 — Integrated Workflows
**Tasks:** Role dashboards; task-derived progress; due/overdue views; activity logging; in-app notifications; search/filter/pagination refinements.
**Exit:** End-to-end Admin → Manager → Employee workflow works.

## M8 — Reports & Optional Integrations
**Tasks:** Basic reports; CSV export if prioritized; repository URL linking; optional read-only GitHub metadata.
**Rule:** OAuth/webhooks/advanced analytics deferred until core is stable.

## M9 — Quality & Hardening
**Tasks:** Unit/integration/frontend tests; security and dependency review; accessibility/responsive review; performance checks; defect fixes.
**Exit:** No unresolved Critical/High release-scope defects; core test suite passes.

## M10 — Release
**Tasks:** Production build; container images; secrets/config; migrations; deployment; smoke tests; docs; release notes; recovery plan.
**Exit:** Deployment and smoke tests verified.

## Feature Definition of Done
Acceptance criteria met; code integrated; validation and permissions implemented; success/failure paths tested; UI loading/empty/error states addressed; docs updated; review complete; meaningful commit created.

## Risk Controls
Prevent scope creep; finalize permissions early; use API contracts; review migrations; automate tests; defer optional integrations; maintain decision log and prioritized backlog.

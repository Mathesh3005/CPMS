# Technical Requirements Document (TRD)
## Company Project Management System (CPMS)

## 1. Architecture
Use a **modular monolith**: Angular client → Spring Boot REST API → PostgreSQL. Keep clear domain boundaries inside one backend deployment. Microservices are out of scope for the initial release.

## 2. Technology Stack
| Layer | Technology |
|---|---|
| Frontend | Angular, TypeScript, Tailwind CSS |
| Frontend routing/forms/http | Angular Router, Reactive Forms, HttpClient |
| Backend | Java 21, Spring Boot, Spring MVC |
| Security | Spring Security, JWT |
| ORM | Spring Data JPA, Hibernate |
| Validation | Bean Validation |
| Database | PostgreSQL |
| Migration | Flyway |
| API Docs | OpenAPI / Swagger |
| Build | Maven |
| Tests | JUnit 5, Mockito, Spring Boot Test, Testcontainers |
| Deployment | Docker, Docker Compose |

## 3. Backend Layering
`Controller → Service → Repository → PostgreSQL`

- **Controller:** HTTP, DTO mapping, status codes.
- **Service:** business rules, transactions, resource authorization.
- **Repository:** persistence queries.
- **DTO:** API contracts; validate inputs.
- **Entity:** persistence model; do not expose directly.
- **Common:** centralized exception handling and consistent errors.

## 4. Backend Package Proposal
```text
com.company.cpms
├── config
├── security
├── auth
├── user
├── employee
├── team
├── project
├── task
├── notification
├── activity
├── dashboard
├── github
└── common
```
Each domain owns its controller/service/repository/DTO/entity as applicable. Avoid circular dependencies and oversized services.

## 5. Frontend Structure Proposal
```text
src/app
├── core       # auth, guards, interceptors, services
├── shared     # reusable components, pipes, directives
├── layouts
└── features
    ├── auth
    ├── dashboard
    ├── employees
    ├── teams
    ├── projects
    ├── tasks
    ├── notifications
    ├── reports
    └── activity
```
Use typed API models and lazy loading where appropriate. Frontend guards are UX features, not security boundaries.

## 6. Initial Domain Model
- User/Employee
- Team/TeamMembership
- Project/ProjectMembership
- Task
- Notification
- ActivityLog
- ProjectRepositoryLink

Relationships, cardinalities, constraints, and deletion semantics must be finalized in the ERD review before implementation.

## 7. API Standards
- Base path: `/api/v1`
- REST resource naming
- DTO-based request/response
- Validation and consistent error payloads
- Correct HTTP status codes
- Server-side search, filtering, sorting, pagination

Candidate endpoints:
- `/auth/login`, `/auth/me`
- `/employees`
- `/teams`
- `/projects`
- `/tasks`
- `/notifications`
- `/activity`
- `/dashboard`

Finalize the contract before implementing each feature.

## 8. Security
- Spring Security
- Secure password encoder (BCrypt or approved alternative)
- JWT signing secret from environment/secrets
- Explicit token expiry and refresh strategy
- Role and resource-level authorization
- Request validation
- Restrictive CORS
- Do not expose sensitive fields
- HTTPS in deployed environments

## 9. Database
PostgreSQL schema managed with Flyway versioned migrations. Use foreign keys, unique/check constraints, query-driven indexes, explicit transactions, timestamps as appropriate, and reviewed archive/soft-delete policies. No manual production schema changes.

## 10. Configuration & Observability
Externalize DB credentials, JWT secret, CORS origins, profiles, ports, and API base URL. Provide placeholder-only `.env.example`. Use structured logs and health checks. Never log tokens, passwords, or sensitive personal information.

## 11. Pending Technical Decisions
- Exact Spring Boot and Angular versions
- Hosting target
- JWT/refresh strategy
- Notification scheduling
- File upload requirements
- GitHub integration scope
- Deployment topology

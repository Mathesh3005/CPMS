# Deployment Plan
## Company Project Management System (CPMS)

## 1. Objectives
Deploy Angular frontend, Spring Boot API, and PostgreSQL with reproducible setup, environment configuration, persistence, health checks, release and recovery documentation. Hosting provider is not yet selected.

## 2. Proposed Topology
Browser → Angular static frontend (web server/CDN as selected) → Spring Boot REST API → PostgreSQL.
Docker Compose is the initial packaging option for local and self-hosted environments; production topology depends on host selection.

## 3. Containers
- Frontend: production Angular build served by web server container.
- Backend: packaged Spring Boot application in a Java runtime container.
- Database: PostgreSQL managed service or container.
Compose may orchestrate local/staging. Use appropriate network boundaries and persistent storage.

## 4. Configuration & Secrets
Externalize DB credentials, JWT signing secret, token settings, CORS origins, frontend API URL, profile, and ports. Commit only `.env.example` placeholders. Use hosting secrets for production. Never log secrets.

## 5. Migrations & Backups
Flyway is the schema migration authority. Review migrations and backup before production changes; verify migration logs. Define backup retention and test restoration before production data is trusted.

## 6. Proposed CI/CD
Commit/push → automated checks → frontend/backend build → container image build → staging deploy → smoke tests → approval → production deploy → post-release verification.
CI provider and registry are pending selection.

## 7. Pre-Deployment Checklist
- Automated tests pass.
- Production builds succeed.
- Container images build.
- Configuration/secrets reviewed.
- Migration reviewed and backup verified.
- CORS and HTTPS plan confirmed.
- Health checks configured.
- Recovery/rollback steps documented.

## 8. Smoke Tests
- Frontend loads and API is reachable.
- Valid login succeeds; invalid login fails.
- Protected routes and endpoints enforce access.
- Admin can view/create employee.
- Manager creates project/task.
- Employee updates assigned task.
- Dashboard, progress, and activity reflect persisted changes.

## 9. Rollback & Recovery
Redeploy previous known-good application images. Database rollback is not assumed to be automatic/safe. Prefer backward-compatible migrations; restore from reviewed backups when necessary. Verify recovery before destructive operations.

## 10. Monitoring
Monitor health, application logs, container status, DB availability, storage, and errors. Do not log tokens/passwords. Monitoring tooling is to be selected based on host and requirements.

## 11. Handover
Provide README, architecture overview, environment reference, local Docker instructions, migrations, deployment steps, smoke tests, backup/restore procedure, release notes, and known limitations.

## 12. Decisions Pending
Hosting provider, domain, TLS/reverse proxy, image registry, CI/CD provider, managed vs container PostgreSQL, backup schedule/retention, monitoring/alerting, and resource sizing.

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

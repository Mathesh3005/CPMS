# CPMS Backend Configuration

The backend reads environment variables and optionally imports a `.env` properties file from its working directory. Do not commit `.env` or put secrets in documentation. `.env.example` contains only non-secret examples and blank credential fields.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DB_URL` | Yes | PostgreSQL JDBC URL, for example `jdbc:postgresql://localhost:5432/cpms_db`. |
| `DB_USERNAME` | Yes | PostgreSQL application account. Use a least-privilege account. |
| `DB_PASSWORD` | Yes | Password for the PostgreSQL application account. |
| `JWT_SECRET` | Yes | Base64-encoded HMAC key; its decoded value must contain at least 32 bytes. |
| `JWT_EXPIRATION_MS` | No | Access-token lifetime in milliseconds; defaults to `900000`. |
| `SERVER_PORT` | No | HTTP port; defaults to `8080`. |
| `CORS_ALLOWED_ORIGINS` | Dev: no; production: yes | Comma-separated exact browser origins. The development fallback is `http://localhost:4200`; production requires this value and rejects `*`. |
| `DB_POOL_MAX_SIZE` | No | Hikari maximum pool size; defaults to `10` in development and `20` in production. |
| `DB_POOL_MIN_IDLE` | No | Hikari minimum idle connections; defaults to `2` in development and `5` in production. |

For a Base64 secret, generate a fresh random value in the deployment environment (for example, `openssl rand -base64 32`). Never reuse the test-profile key outside tests.

## Profiles

- `dev` is the default profile. It uses exact local Angular origin `http://localhost:4200`, application-level DEBUG logging, and SQL statement logging without bind values. Database credentials and JWT secret remain required from the environment.
- `test` uses a deliberately unusable local JDBC port as a guard against accidental connections to a developer or production database. Integration tests override it with the disposable PostgreSQL 18.6 Testcontainers connection and a test-only JWT key.
- `prod` requires explicit `CORS_ALLOWED_ORIGINS` and inherits required `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET`. It disables SQL and bind-value logging and does not fall back to development origins.

Select production with `SPRING_PROFILES_ACTIVE=prod`. The default port is `8080`; set `SERVER_PORT` to override it.

## Database and migrations

The JDBC driver is PostgreSQL. HikariCP pool size and timeouts are configured in `application.properties`. JPA uses `spring.jpa.hibernate.ddl-auto=validate` and `spring.jpa.open-in-view=false`. Flyway is enabled at `classpath:db/migration`; migrations run at startup and are validated. Existing migrations V1–V6 are immutable.

## JWT and security

`JWT_SECRET` must be valid Base64 encoding for at least 32 decoded bytes. Invalid encoding or insufficient key length prevents startup. `JWT_EXPIRATION_MS` is configurable and must be positive. JWTs are signed with HS256, validated for signature, expiry, subject, and access-token type, and checked against the current enabled user. Authorities are loaded from the database, not trusted from a client-supplied role claim.

The API is stateless; CSRF, form login, and HTTP Basic are disabled. Only `POST /api/v1/auth/login`, `GET /actuator/health`, Swagger/OpenAPI resources, and valid CORS preflight requests are public. Other requests require authentication. Security responses use 401 for unauthenticated requests and 403 for denied access.

The current authentication scope does not include public registration, token revocation, or refresh tokens. Access tokens remain valid until expiry unless the associated user is disabled; plan revocation/refresh support separately if session termination or long-lived sessions are required.

## CORS, OpenAPI, and Actuator

CORS uses comma-separated exact origins from `CORS_ALLOWED_ORIGINS`, permits GET/POST/PUT/PATCH/DELETE/OPTIONS and the Authorization/Content-Type/Accept request headers, exposes Authorization/Location, and does not allow cookies (`allowCredentials=false`) because authentication uses bearer tokens. Production wildcard origins are rejected.

Swagger UI is at `/swagger-ui/index.html`; the OpenAPI document is at `/v3/api-docs`. The OpenAPI components include an HTTP Bearer JWT security scheme for secured operations. Actuator exposes only `health`, and health details/components are not exposed.

# CPMS Backend Security Audit Report

**Assessment date:** 2026-11-28. **Scope:** source/config review, existing passing integration tests, local read-only smoke requests, and disposable Testcontainers PostgreSQL. This is a defensive assessment; no production target, brute-force traffic, destructive SQL, or exploitation was attempted.

## Executive result

- **Critical confirmed:** 0. **High confirmed:** 0.
- No tested path demonstrated an authentication bypass, cross-user notification access, unauthorized project visibility, SQL injection, or activity-log mutation.
- This is not a full security clearance: 11 of 42 API operations lack HTTP integration coverage; no Postman/Newman run, production-profile run, dependency CVE scan, TLS/edge verification, or full input matrix was completed.

## Findings and residual risks

| ID | Severity | Finding and evidence | Status / minimal recommendation |
|---|---|---|---|
| SEC-01 | Medium (operational) | The application does not implement login throttling. `deployment/nginx/cpms-rate-limit.conf` supplies an edge rule (5 requests/minute plus burst 5), but the local application is not behind that Nginx configuration and no `429` behavior was verified. | **Open / deployment-dependent.** Ensure the rule or equivalent gateway/WAF policy is actually deployed on `/api/v1/auth/login`, that the backend is not publicly reachable around it, and that forwarded client-IP headers are trusted only from the edge. Verify a controlled `429` test in a staging environment. |
| SEC-02 | Low (environment-dependent) | Swagger/OpenAPI is public in the local dev runtime (`/swagger-ui/index.html` returned 200; `/v3/api-docs` is permit-all in `SecurityConfig`). The production properties set both springdoc flags from `OPENAPI_ENABLED:false`, and production CORS requires an explicit origin list, but the prod profile was not launched. | **Mitigated by config, deployment unverified.** Confirm the production profile is active and `OPENAPI_ENABLED` is unset/false unless exposure is explicitly approved. |
| SEC-03 | Low (environment-dependent) | The local HTTP response has `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY`; no `Content-Security-Policy` or `Strict-Transport-Security` was observed. This was plain HTTP on localhost, so absence of HSTS there does not establish a production TLS defect. | **Unconfirmed.** Verify TLS termination and HSTS at the public edge; consider a restrictive CSP for Swagger UI. Re-check actual deployed response headers. |
| SEC-04 | Low (residual trust boundary) | V7 rejects ordinary activity-log `UPDATE`, `DELETE`, and `TRUNCATE`, and integration tests verify append-only behavior. A database owner/superuser can still alter/drop triggers or schema; this is a PostgreSQL privilege boundary, not a bypass observed for the application role. | **Residual risk.** Run the app with a least-privileged DB role that does not own the schema/table and cannot change triggers/DDL; grant only required `SELECT`/`INSERT` on activity logs. |
| SEC-05 | Informational | The Maven dependencies resolved for the build, but no dependency vulnerability scanner/CVE database was run. Dependency versions in `pom.xml` are not a vulnerability assessment. | **Open verification item.** Run an approved dependency scanner (OWASP Dependency-Check, SCA service, or equivalent) with current vulnerability data and review/remediate findings. |
| SEC-06 | Informational | No application-wide throttling or stress testing; only 31/42 operations have integration coverage. Broad malformed-input, page-size, alternate-method, and object/property authorization permutations remain untested. | **Coverage gap, not a confirmed bug.** Expand regression cases before release; do not infer safety from untested endpoints. |

## OWASP API Security Top 10 mapping

1. **BOLA:** Positive/negative HTTP tests cover employee profile scoping, project visibility, task project scope, notification recipient isolation, and activity project visibility. Cross-scope examples return `404` and notification rows remain unchanged. Other resources/roles and all 11 untested operations need coverage.
2. **Broken Authentication:** JWT tests cover login/token validation cases; implementation uses BCrypt strength 12, HS256, a Base64 key minimum of 32 decoded bytes, token type and expiry checks, and a 15-minute default lifetime. No refresh/logout endpoint exists. Login throttling is an edge responsibility and remains deployment-dependent.
3. **Broken Object Property Level Authorization:** Request DTOs are explicit rather than entities; code review notes project-manager phone redaction and activity responses excluding credentials. Full property-level assertions for every DTO/role were not performed.
4. **Unrestricted Resource Consumption:** Pageable parameters document a maximum size of 100, but invalid/extreme bounds, request-body size limits, and rate behavior were not comprehensively tested. Login throttling gap is SEC-01.
5. **Broken Function Level Authorization:** Integration tests verify employee denial for employee creation and manager denial for global team-member mutations; project/task restrictions are exercised. This does not cover every role/endpoint combination.
6. **Unrestricted Access to Sensitive Business Flows:** No per-user/application login throttle was found. The edge configuration must be deployed and verified; no repeated-login test was run.
7. **SSRF:** No outbound fetch of `repositoryUrl` was identified; source validates and stores the URL. No SSRF sink or upload endpoint was found in the inventoried API. This is a code-review observation, not an active exploit test.
8. **Security Misconfiguration:** Local runtime is the dev profile with public Swagger. Production properties disable docs by default, require CORS origins, suppress server error details, and turn off SQL/bind logging. Production profile, CORS preflight, TLS, DB grants, and secret rotation were not runtime-verified.
9. **Improper Inventory Management:** The current OpenAPI surface contains 42 API operations. No registration, refresh, logout, upload, or direct activity-write operation was found. Swagger is enabled locally and configured off by default in production.
10. **Unsafe Consumption of APIs:** No outbound third-party API consumption was identified in the inventoried backend. `repositoryUrl` is data only in the reviewed path.

## Additional technical checks

- **SQL injection:** Source search found no `createNativeQuery`, `nativeQuery=true`, JDBC statement construction, or direct JDBC calls in production Java sources. Repository specifications/derived queries use framework binding. No hostile SQL strings were submitted; conclusion is “no unsafe sink identified in reviewed code,” not an exploit-proof guarantee.
- **Mass assignment:** Controllers accept request DTOs, not JPA entity objects. Review found no arbitrary entity binding.
- **CORS/CSRF:** CORS uses configured origins, fixed methods/headers, `allowCredentials=false`, and rejects wildcard origins in the prod profile. Security is stateless Bearer-token auth with CSRF disabled and no cookie-based auth observed. CORS preflight behavior was not tested.
- **Error leakage:** Live unauthenticated response was a generic 401 JSON error; `server.error.include-message`, binding errors, and stacktrace are disabled in base config. No stack trace/SQL detail was observed in this check.
- **Database/activity integrity:** Testcontainers verifies V7 append-only trigger behavior, V8 case-insensitive team uniqueness, and relevant row effects. Existing developer `cpms_db` was not reset or changed.
- **Headers:** Local HTTP smoke observed `X-Content-Type-Options` and `X-Frame-Options`; HSTS is meaningful only on TLS. Production-edge headers remain unverified.

## Fix status

Current source includes resource-level authorization, recipient-scoped notifications, append-only activity logging, case-insensitive team-name uniqueness, sanitized employee/activity responses, production Swagger/CORS controls, and an Nginx rate-limit configuration. The passing suite verifies several critical paths (see `POSTMAN_TESTING_REPORT.md`), but this report cannot attribute every change to this audit or claim every deployment control is active. SEC-01 and the environment-dependent items above remain open until verified in staging/production-like infrastructure.

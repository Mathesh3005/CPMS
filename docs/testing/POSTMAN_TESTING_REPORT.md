# CPMS Postman / API Testing Report

**Assessment date:** 2026-11-28. **Postman execution status:** Not executed. Neither Postman nor Newman is installed in this environment. No Postman response is represented as a pass. A v2.1 collection and secret-free environment template accompany this report.

## Coverage summary

| Measure | Result |
|---|---:|
| OpenAPI operations discovered | 42 |
| Unique operations with passing HTTP integration evidence | 31 |
| Operations with no HTTP integration coverage | 11 |
| Postman/Newman requests actually executed | 0 |
| Maven JUnit tests passed | 76 / 76 (53 unit + 23 integration) |
| Live read-only smoke requests | 3 / 3 expected outcomes |

The 31 operations below were exercised by tests using the running Spring application on a random test port. These are not Postman executions. Unit tests are included in the 76 JUnit count but do not count as endpoint tests. The 3 live smoke requests were `GET /actuator/health` (200/UP), unauthenticated `GET /api/v1/employees` (401), and `GET /swagger-ui/index.html` (200) against `localhost:8080`.

## Endpoint-by-endpoint evidence

Status “HTTP integration PASS” means the current suite exercised the endpoint and its cited behavior; it does not mean every requested negative/boundary case was tested. “Not tested” means no HTTP-level integration evidence was found for that operation.

| Method and path | Actual integration evidence | Result |
|---|---|---|
| POST `/api/v1/auth/login` | Valid login returns 200/access token; auth integration tests cover invalid, missing, inactive-account and invalid/expired/tampered token behavior | HTTP integration PASS |
| GET `/api/v1/employees` | 200 for authorized query/page; 401 without bearer | HTTP integration PASS |
| POST `/api/v1/employees` | 201 for admin; 403 for employee; response excludes password | HTTP integration PASS |
| GET `/api/v1/employees/{id}` | 200 for permitted profile; 404 for another employee’s profile; manager access tested | HTTP integration PASS |
| PUT `/api/v1/employees/{id}` | No request found in integration tests | Not tested |
| PATCH `/api/v1/employees/{id}/deactivate` | 204 for admin; membership of inactive employee is rejected with 409 | HTTP integration PASS |
| GET `/api/v1/employees/search` | No request found in integration tests | Not tested |
| GET `/api/v1/teams` | No request found in integration tests | Not tested |
| POST `/api/v1/teams` | 201 team creation | HTTP integration PASS |
| GET `/api/v1/teams/{id}` | No request found in integration tests | Not tested |
| PUT `/api/v1/teams/{id}` | No request found in integration tests | Not tested |
| POST `/api/v1/teams/{teamId}/members/{employeeId}` | Admin success 201, manager denial 403, duplicate 409 | HTTP integration PASS |
| DELETE `/api/v1/teams/{teamId}/members/{employeeId}` | Admin success 204; manager denial 403; soft-removal DB state checked | HTTP integration PASS |
| PATCH `/api/v1/teams/{id}/deactivate` | No request found in integration tests | Not tested |
| GET `/api/v1/teams/{teamId}/members` | No request found in integration tests | Not tested |
| GET `/api/v1/teams/search` | No request found in integration tests | Not tested |
| GET `/api/v1/projects` | 200 with search/manager/page filters | HTTP integration PASS |
| POST `/api/v1/projects` | 201 project creation; activity actor/action is checked | HTTP integration PASS |
| GET `/api/v1/projects/{id}` | 200 for manager/member; 404 for unrelated manager/employee | HTTP integration PASS |
| PUT `/api/v1/projects/{id}` | No request found in integration tests | Not tested |
| POST `/api/v1/projects/{projectId}/teams/{teamId}` | 201; global team membership is not implicitly copied; archived project returns 409 | HTTP integration PASS |
| DELETE `/api/v1/projects/{projectId}/teams/{teamId}` | 204; project member remains independently assigned | HTTP integration PASS |
| POST `/api/v1/projects/{projectId}/members/{employeeId}` | 201; duplicate, inactive employee, and archived-project cases return 409 | HTTP integration PASS |
| DELETE `/api/v1/projects/{projectId}/members/{employeeId}` | 204; subsequent project visibility is removed | HTTP integration PASS |
| PATCH `/api/v1/projects/{id}/status` | 200 for a valid status transition | HTTP integration PASS |
| PATCH `/api/v1/projects/{id}/archive` | 204; DB archive timestamp checked; later mutation is rejected | HTTP integration PASS |
| GET `/api/v1/projects/{projectId}/teams` | No request found in integration tests | Not tested |
| GET `/api/v1/projects/{projectId}/members` | 200; empty and assigned member results checked | HTTP integration PASS |
| GET `/api/v1/projects/{projectId}/activity` | 200 with actor/action/target/timestamp; no password/token fields; unrelated manager receives 404 | HTTP integration PASS |
| GET `/api/v1/projects/search` | Distinct route not called (filtered `/projects` list was tested) | Not tested |
| GET `/api/v1/tasks` | 200 list/filter/page behavior | HTTP integration PASS |
| POST `/api/v1/tasks` | 201 valid task; invalid required/date data and archived-project behavior tested | HTTP integration PASS |
| GET `/api/v1/tasks/{id}` | 200 allowed task; cross-project visibility is denied | HTTP integration PASS |
| PUT `/api/v1/tasks/{id}` | 200 authorized update; employee denial tested | HTTP integration PASS |
| PUT `/api/v1/tasks/{id}/assignee` | 200 valid assignment; assigning a non-project member is rejected | HTTP integration PASS |
| DELETE `/api/v1/tasks/{id}/assignee` | 204 unassignment | HTTP integration PASS |
| PATCH `/api/v1/tasks/{id}/status` | 200 valid update; archived-project mutation rejected | HTTP integration PASS |
| PATCH `/api/v1/tasks/{id}/priority` | 200 valid update | HTTP integration PASS |
| GET `/api/v1/notifications` | 200; recipient sees own notification only; paging/unread filter checked | HTTP integration PASS |
| GET `/api/v1/notifications/unread-count` | 200 with recipient-specific count | HTTP integration PASS |
| PATCH `/api/v1/notifications/{id}/read` | 200 for owner; other user receives 404 and row remains unread | HTTP integration PASS |
| PATCH `/api/v1/notifications/read-all` | 200; only caller’s unread rows change | HTTP integration PASS |

## Negative, authorization, and database evidence

- Observed status checks include unauthenticated `401`, role denial `403`, non-visible resources `404`, duplicate/inactive/archived state `409`, invalid auth/input `400`/`401`, and expected successful `200`/`201`/`204` responses.
- Direct DB assertions in Testcontainers verify notification read isolation, team soft-removal, project archive timestamps, and activity timestamps. V7 append-only behavior and V8 case-insensitive team uniqueness are covered by database integration tests.
- Pagination evidence is limited to positive `size=1` and empty-page/list behavior. Invalid page/size bounds and maximum-size behavior were not comprehensively executed.
- No hostile SQL payloads, high-volume requests, production requests, or destructive database operations were run. HTTP method mismatches, every endpoint’s null/type/empty-body matrix, complete schema validation, and all cross-role permutations remain incomplete.

## Collection/environment usage

`CPMS_API_TEST_COLLECTION.json` contains one positive request for each of the 42 discovered operations plus 9 representative security/negative requests (51 requests total). It includes status/body checks, login token storage, and resource ID chaining. Requests require a local test account and seeded IDs for `project_manager_id`, `employee_id`, team/project/task, and notification; set environment credentials manually. `refresh_token` remains an empty placeholder because no refresh flow exists. It contains no passwords, JWTs, or production secrets. The collection is a starting executable suite, not evidence that these 51 requests have been run.

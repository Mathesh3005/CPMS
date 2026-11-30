# CPMS Testing / Fixes Changelog

**Assessment date:** 2026-11-28. This changelog records the backend worktree edits visible during verification plus the QA artifacts. The checkout already contained staged, unstaged, and untracked code changes when this continuation began; the list below does not assert that every source change was authored during this QA pass. No existing changes were reverted or staged by this report-writing step.

## Existing backend changes observed and verified in current source

| Files | Purpose / observed change | Regression evidence |
|---|---|---|
| `src/main/java/com/cpms/cpms_backend/employee/controller/EmployeeController.java`, `employee/service/EmployeeService.java` | Employee profile creation/update/deactivation and scoped detail/search behavior; employee creation is explicitly `201`; inactive user/profile linking guarded; sensitive employee data is redacted by role. | `EmployeeServiceTest`, `CoreManagementIntegrationTest`; employee create/read/deactivate paths tested. Employee update/search HTTP routes remain uncovered. |
| `src/main/java/com/cpms/cpms_backend/team/repository/TeamRepository.java`, `team/service/TeamService.java`, `src/main/resources/db/migration/V8__case_insensitive_team_name_uniqueness.sql` | Admin-only global team membership mutation and case-insensitive name collision protection, including DB unique index. | `TeamServiceTest`, `CoreManagementIntegrationTest`, `DatabaseIntegrationTest`; duplicate membership, role denial, removal and DB uniqueness scenarios. |
| `src/main/java/com/cpms/cpms_backend/project/service/ProjectService.java`, `task/service/TaskService.java` | Project/member/task visibility and mutation scopes, inactive-member validation, archive restrictions, task assignment/status/priority operations; project/team association does not implicitly copy team membership. | `CoreManagementIntegrationTest`, `TaskManagementIntegrationTest`; project/resource isolation and task workflow cases. Project update and several list/detail routes remain uncovered. |
| `src/main/java/com/cpms/cpms_backend/notification/controller/NotificationController.java`, `notification/dto/NotificationResponse.java`, `notification/dto/UnreadCountResponse.java`, `notification/service/NotificationService.java`, `notification/repository/NotificationRepository.java` | Recipient-scoped notification list/count/read/read-all operations with pagination and explicit response DTOs. | `NotificationServiceTest`, `NotificationActivityIntegrationTest`; cross-user access returns 404 and DB state remains isolated. |
| `src/main/java/com/cpms/cpms_backend/activity/controller/ActivityController.java`, `activity/dto/ActivityLogResponse.java`, `activity/service/ActivityEventService.java`, `activity/service/ActivityFeedService.java`, `activity/repository/ActivityLogRepository.java`, `src/main/resources/db/migration/V7__enforce_activity_log_immutability.sql` | Transactional activity writes/feed, credential-safe event response, no repository mutation API, and DB triggers rejecting update/delete/truncate. | `DatabaseIntegrationTest`, `NotificationActivityIntegrationTest`; actor/action/target/time and project isolation checked. |
| `src/main/resources/application-prod.properties`, `deployment/nginx/cpms-rate-limit.conf` | Production defaults disable Springdoc, require explicit CORS origins, avoid SQL logs; Nginx example rate-limits the login route. | Configuration/source review only. Production profile and live Nginx/429 behavior were not executed. |
| `pom.xml` | Maven dependency/test plugin configuration for unit and Failsafe integration tests and Testcontainers. | `mvnw.cmd clean verify`: 76/76 tests passed. No dependency CVE scan was run. |
| `src/test/java/com/cpms/cpms_backend/auth/integration/JwtAuthenticationIntegrationTest.java`, `src/test/java/com/cpms/cpms_backend/config/DatabaseIntegrationTest.java`, `src/test/java/com/cpms/cpms_backend/employee/service/EmployeeServiceTest.java`, `src/test/java/com/cpms/cpms_backend/management/integration/CoreManagementIntegrationTest.java`, `src/test/java/com/cpms/cpms_backend/team/service/TeamServiceTest.java`, `src/test/java/com/cpms/cpms_backend/notification/service/NotificationServiceTest.java`, `src/test/java/com/cpms/cpms_backend/notification/integration/NotificationActivityIntegrationTest.java` | Test fixtures/regressions for JWT, database integrity, employee inactive-account handling, global-team authorization, notifications, and activity isolation. | Full Maven suite passed. `NotificationActivityIntegrationTest.java` was staged in the repository before this report step; preserved as-is. |

## Other backend documentation/configuration files present in the worktree

- `API_ENDPOINTS.md`, `BACKEND_COMPLETION_NOTES.md`, `RELEASE_CHECKLIST.md`, `SECURITY_REVIEW.md`, and `TEST_FAILURE_FIXES.md` were present as untracked files; retained untouched. Their prior execution-status statements may predate the current passing Maven run.
- Current source inventory also reports these as untracked/added backend implementation files: the activity controller/DTO/services, notification controller/DTOs/service, V7 and V8 migrations, `NotificationServiceTest.java`, and `NotificationActivityIntegrationTest.java`.

## QA deliverables created

- `docs/testing/API_INVENTORY.md` — 42 operations and actual auth/DTO/role context.
- `docs/testing/POSTMAN_TESTING_REPORT.md` — per-operation evidence and gaps; explicitly records Postman as not executed.
- `docs/testing/SECURITY_AUDIT_REPORT.md` — findings, severity, evidence, status, and mitigations.
- `docs/testing/BUG_REPORT.md` — reproduced-defect result and unconfirmed coverage/operational gaps.
- `docs/testing/TEST_EXECUTION_REPORT.md` — Maven and live smoke results, counts, and limitations.
- `docs/testing/FIXES_CHANGELOG.md` — this worktree/change summary.
- `docs/testing/CPMS_API_TEST_COLLECTION.json` — Postman v2.1 collection (42 positive route templates + 9 representative negative/security templates).
- `docs/testing/CPMS_LOCAL_ENVIRONMENT.json` — Postman environment with blank credential/token placeholders and no secrets.

## Fix status caveat

Regression tests confirm the behaviors stated above for the cases they execute. Because no clean baseline checkout was available for before/after comparison, this file does not claim that every observed worktree change is a newly discovered or newly fixed defect. Outstanding endpoint/deployment/dependency coverage is listed in `BUG_REPORT.md`, `SECURITY_AUDIT_REPORT.md`, and `TEST_EXECUTION_REPORT.md`.

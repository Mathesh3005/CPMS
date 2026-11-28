# Test Failure Fixes

This patch addresses the two failures reported by the local `mvnw.cmd clean verify` run.

## 1. EmployeeServiceTest inactive-account fixture

The shared mock-user fixture now defaults `User.getActive()` to `true`, matching the normal persisted-user default. The existing explicit-link test therefore exercises linking an active employee account. A separate test explicitly marks the account inactive and verifies that employee creation returns HTTP 409 and does not persist an employee profile.

The production guard in `EmployeeService.resolveUser` remains unchanged: inactive accounts cannot be linked.

## 2. CoreManagementIntegrationTest global team membership authorization

The integration test now reflects the security boundary implemented in `TeamService`: team membership is global and can affect multiple projects, so only administrators can add or remove global team members. It verifies that a project manager receives HTTP 403, while an administrator can add/remove the member and duplicate membership still returns HTTP 409.

The production authorization guard remains unchanged; the test expectations were corrected to match the intended least-privilege policy.

## Verification

The uploaded Maven log showed 71 tests with one failure and one error. The fixes above directly address those two reported cases. A fresh Maven run was not executable in this packaging environment because the Maven 3.10.1 wrapper distribution and project dependencies are not cached locally and external Maven Central access is unavailable. Run `./mvnw clean verify` (or `mvnw.cmd clean verify` on Windows) after extracting this ZIP to confirm the full suite in the user's environment.

package com.cpms.cpms_backend.task.integration;

import com.cpms.cpms_backend.config.AbstractIntegrationTest;
import com.cpms.cpms_backend.user.enums.Role;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class TaskManagementIntegrationTest extends AbstractIntegrationTest {

    private static final String PASSWORD = "TaskIntegrationPassword123!";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    @Test
    void managesTasksWithScopedAuthorizationFiltersAndDatabaseConstraints() throws Exception {
        Account admin = createAccount(Role.ADMIN);
        Account manager = createAccount(Role.PROJECT_MANAGER);
        Account otherManager = createAccount(Role.PROJECT_MANAGER);
        Account employeeAccount = createAccount(Role.EMPLOYEE);
        Account otherEmployeeAccount = createAccount(Role.EMPLOYEE);
        String adminToken = login(admin.email());
        String managerToken = login(manager.email());
        String otherManagerToken = login(otherManager.email());
        String employeeToken = login(employeeAccount.email());
        String otherEmployeeToken = login(otherEmployeeAccount.email());

        String employeeId = createEmployee(adminToken, "TASK-EMP-1", employeeAccount.id());
        String otherEmployeeId = createEmployee(adminToken, "TASK-EMP-2", otherEmployeeAccount.id());
        String projectId = createProject(managerToken, manager.id());
        assertEquals(201, send("POST", "/api/v1/projects/" + projectId + "/members/" + employeeId,
                managerToken, null).statusCode());

        LocalDate yesterday = LocalDate.now(ZoneOffset.UTC).minusDays(1);
        String invalidDates = taskJson(projectId, "Invalid date range", "HIGH",
                yesterday.plusDays(2), yesterday);
        assertEquals(400, send("POST", "/api/v1/tasks", managerToken, invalidDates).statusCode());
        assertEquals(400, send("POST", "/api/v1/tasks", managerToken,
                "{\"projectId\":\"" + projectId + "\",\"title\":\" \"}").statusCode());

        HttpResponse<String> created = send("POST", "/api/v1/tasks", managerToken,
                taskJson(projectId, "Prepare report", "HIGH", null, yesterday));
        assertEquals(201, created.statusCode(), created.body());
        assertTrue(created.body().contains("\"overdue\":true"));
        String taskId = idFrom(created.body(), "id");

        HttpResponse<String> secondCreated = send("POST", "/api/v1/tasks", adminToken,
                taskJson(projectId, "Review roadmap", "MEDIUM", null, null));
        assertEquals(201, secondCreated.statusCode(), secondCreated.body());
        String secondTaskId = idFrom(secondCreated.body(), "id");

        HttpResponse<String> filtered = send("GET", "/api/v1/tasks?projectId=" + projectId
                + "&status=TODO&priority=HIGH&q=report&size=10", managerToken, null);
        assertEquals(200, filtered.statusCode());
        assertTrue(filtered.body().contains("\"totalElements\":1"));
        assertTrue(filtered.body().contains("Prepare report"));
        assertFalse(filtered.body().contains("Review roadmap"));

        HttpResponse<String> page = send("GET", "/api/v1/tasks?projectId=" + projectId + "&size=1",
                managerToken, null);
        assertEquals(200, page.statusCode());
        assertTrue(page.body().contains("\"totalElements\":2"));
        assertTrue(page.body().contains("\"totalPages\":2"));
        assertTrue(page.body().contains("\"size\":1"));

        assertEquals(200, send("GET", "/api/v1/tasks/" + taskId, employeeToken, null).statusCode());
        assertEquals(404, send("GET", "/api/v1/tasks/" + taskId, otherEmployeeToken, null).statusCode());
        assertEquals(404, send("GET", "/api/v1/tasks/" + taskId, otherManagerToken, null).statusCode());
        assertEquals(403, send("PUT", "/api/v1/tasks/" + taskId, employeeToken,
                "{\"title\":\"Employee edit\"}").statusCode());

        assertEquals(409, send("PUT", "/api/v1/tasks/" + taskId + "/assignee", managerToken,
                "{\"employeeId\":\"" + otherEmployeeId + "\"}").statusCode());
        HttpResponse<String> assigned = send("PUT", "/api/v1/tasks/" + taskId + "/assignee", managerToken,
                "{\"employeeId\":\"" + employeeId + "\"}");
        assertEquals(200, assigned.statusCode(), assigned.body());
        assertEquals(employeeId, valueFrom(assigned.body(), "assigneeId"));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT count(*) FROM tasks WHERE id = ? AND assignee_id = ?",
                Integer.class, UUID.fromString(taskId), UUID.fromString(employeeId)));
        assertTrue(send("GET", "/api/v1/tasks?assigneeId=" + employeeId, employeeToken, null)
                .body().contains("\"totalElements\":1"));

        HttpResponse<String> updated = send("PUT", "/api/v1/tasks/" + taskId, adminToken,
                "{\"title\":\"Updated report\",\"description\":\"Verified\"}");
        assertEquals(200, updated.statusCode(), updated.body());
        assertTrue(updated.body().contains("Updated report"));
        assertEquals(200, send("PATCH", "/api/v1/tasks/" + taskId + "/priority", adminToken,
                "{\"priority\":\"URGENT\"}").statusCode());
        HttpResponse<String> completed = send("PATCH", "/api/v1/tasks/" + taskId + "/status", managerToken,
                "{\"status\":\"COMPLETED\"}");
        assertEquals(200, completed.statusCode(), completed.body());
        assertTrue(completed.body().contains("\"overdue\":false"));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT count(*) FROM tasks WHERE id = ? AND status = 'COMPLETED' AND completed_at IS NOT NULL",
                Integer.class, UUID.fromString(taskId)));

        assertEquals(204, send("DELETE", "/api/v1/tasks/" + taskId + "/assignee", adminToken, null).statusCode());
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT count(*) FROM tasks WHERE id = ? AND assignee_id IS NULL",
                Integer.class, UUID.fromString(taskId)));

        assertEquals(204, send("PATCH", "/api/v1/projects/" + projectId + "/archive", managerToken, null)
                .statusCode());
        assertEquals(409, send("PATCH", "/api/v1/tasks/" + secondTaskId + "/status", managerToken,
                "{\"status\":\"IN_PROGRESS\"}").statusCode());
        assertEquals(409, send("POST", "/api/v1/tasks", managerToken,
                taskJson(projectId, "Blocked on archive", "LOW", null, null)).statusCode());

        UUID nonexistentMemberId = UUID.randomUUID();
        assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(
                "INSERT INTO tasks (project_id, title, assignee_id, status, priority, created_by) "
                        + "VALUES (?, ?, ?, 'TODO', 'MEDIUM', ?)",
                UUID.fromString(projectId), "Constraint check", nonexistentMemberId, manager.id()
        ));
    }

    private String createEmployee(String adminToken, String code, UUID userId) throws Exception {
        HttpResponse<String> response = send("POST", "/api/v1/employees", adminToken,
                "{\"employeeCode\":\"" + code + "\",\"fullName\":\"" + code
                        + "\",\"department\":\"Engineering\",\"designation\":\"Engineer\","
                        + "\"userId\":\"" + userId + "\"}");
        assertEquals(201, response.statusCode(), response.body());
        return idFrom(response.body(), "id");
    }

    private String createProject(String managerToken, UUID managerId) throws Exception {
        String code = "TASK-" + UUID.randomUUID().toString().substring(0, 8);
        HttpResponse<String> response = send("POST", "/api/v1/projects", managerToken,
                "{\"projectCode\":\"" + code + "\",\"name\":\"Task Integration Project\","
                        + "\"managerId\":\"" + managerId + "\"}");
        assertEquals(201, response.statusCode(), response.body());
        return idFrom(response.body(), "id");
    }

    private String taskJson(String projectId, String title, String priority, LocalDate startDate, LocalDate dueDate) {
        String dates = (startDate == null ? "" : ",\"startDate\":\"" + startDate + "\"")
                + (dueDate == null ? "" : ",\"dueDate\":\"" + dueDate + "\"");
        return "{\"projectId\":\"" + projectId + "\",\"title\":\"" + title
                + "\",\"priority\":\"" + priority + "\"" + dates + "}";
    }

    private Account createAccount(Role role) {
        String email = UUID.randomUUID() + "@task-integration.test";
        UUID id = jdbcTemplate.queryForObject(
                "INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, ?, TRUE) RETURNING id",
                (resultSet, rowNumber) -> resultSet.getObject("id", UUID.class),
                email, passwordEncoder.encode(PASSWORD), role.name());
        return new Account(id, email);
    }

    private String login(String email) throws Exception {
        HttpResponse<String> response = send("POST", "/api/v1/auth/login", null,
                "{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}");
        assertEquals(200, response.statusCode(), response.body());
        return valueFrom(response.body(), "accessToken");
    }

    private HttpResponse<String> send(String method, String path, String token, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path));
        if (token != null) {
            builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        if (body != null) {
            builder.header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE);
        }
        HttpRequest.BodyPublisher publisher = body == null
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body);
        return httpClient.send(builder.method(method, publisher).build(), HttpResponse.BodyHandlers.ofString());
    }

    private String idFrom(String json, String field) {
        return valueFrom(json, field);
    }

    private String valueFrom(String json, String field) {
        Matcher matcher = Pattern.compile("\"" + Pattern.quote(field) + "\"\\s*:\\s*\"([^\"]+)\"")
                .matcher(json);
        assertTrue(matcher.find(), "Missing " + field + " in response: " + json);
        return matcher.group(1);
    }

    private record Account(UUID id, String email) {
    }
}

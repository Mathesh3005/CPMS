package com.cpms.cpms_backend.management.integration;

import com.cpms.cpms_backend.config.AbstractIntegrationTest;
import com.cpms.cpms_backend.user.enums.Role;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class CoreManagementIntegrationTest extends AbstractIntegrationTest {

    private static final String PASSWORD = "IntegrationPassword123!";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    @Test
    void enforcesManagementAuthorizationAndExplicitProjectMembershipOverHttp() throws Exception {
        Account admin = createAccount(Role.ADMIN);
        Account manager = createAccount(Role.PROJECT_MANAGER);
        Account otherManager = createAccount(Role.PROJECT_MANAGER);
        Account employeeAccount = createAccount(Role.EMPLOYEE);
        Account otherEmployeeAccount = createAccount(Role.EMPLOYEE);

        assertEquals(401, send("GET", "/api/v1/employees", null, null).statusCode());

        String adminToken = login(admin.email());
        String managerToken = login(manager.email());
        String otherManagerToken = login(otherManager.email());
        String employeeToken = login(employeeAccount.email());
        String otherEmployeeToken = login(otherEmployeeAccount.email());

        HttpResponse<String> employeeOneResponse = send("POST", "/api/v1/employees", adminToken,
                employeeJson("EMP-001", "Employee One", employeeAccount.id()));
        HttpResponse<String> employeeTwoResponse = send("POST", "/api/v1/employees", adminToken,
                employeeJson("EMP-002", "Employee Two", otherEmployeeAccount.id()));
        assertEquals(201, employeeOneResponse.statusCode());
        assertEquals(201, employeeTwoResponse.statusCode());
        assertFalse(employeeOneResponse.body().contains("password"));
        String employeeOneId = idFrom(employeeOneResponse.body(), "id");
        String employeeTwoId = idFrom(employeeTwoResponse.body(), "id");

        assertEquals(200, send("GET", "/api/v1/employees/" + employeeOneId,
                employeeToken, null).statusCode());
        assertEquals(404, send("GET", "/api/v1/employees/" + employeeTwoId,
                employeeToken, null).statusCode());
        assertEquals(200, send("GET", "/api/v1/employees/" + employeeOneId,
                managerToken, null).statusCode());
        assertEquals(403, send("POST", "/api/v1/employees", employeeToken,
                employeeJson("EMP-003", "Forbidden", null)).statusCode());

        HttpResponse<String> employeePage = send("GET",
                "/api/v1/employees?department=Engineering&status=ACTIVE&size=1", adminToken, null);
        assertEquals(200, employeePage.statusCode());
        assertTrue(employeePage.body().contains("\"totalElements\":2"));
        assertTrue(employeePage.body().contains("\"size\":1"));

        HttpResponse<String> teamResponse = send("POST", "/api/v1/teams", adminToken,
                "{\"name\":\"Core Team\",\"description\":\"Integration test team\"}");
        assertEquals(201, teamResponse.statusCode());
        String teamId = idFrom(teamResponse.body(), "id");
        assertEquals(201, send("POST", "/api/v1/teams/" + teamId + "/members/" + employeeOneId,
                adminToken, null).statusCode());

        String projectJson = """
                {"projectCode":"CORE-1","name":"Core Project","managerId":"%s","repositoryUrl":"https://example.test/repo"}
                """.formatted(manager.id());
        HttpResponse<String> projectResponse = send("POST", "/api/v1/projects", managerToken, projectJson);
        assertEquals(201, projectResponse.statusCode());
        String projectId = idFrom(projectResponse.body(), "id");

        assertEquals("[]", send("GET", "/api/v1/projects/" + projectId + "/members",
                managerToken, null).body());
        assertEquals(201, send("POST", "/api/v1/projects/" + projectId + "/teams/" + teamId,
                managerToken, null).statusCode());
        assertEquals("[]", send("GET", "/api/v1/projects/" + projectId + "/members",
                managerToken, null).body());

        assertEquals(404, send("GET", "/api/v1/projects/" + projectId,
                otherManagerToken, null).statusCode());
        // Team membership is global, so only administrators may mutate it.
        assertEquals(403, send("POST", "/api/v1/teams/" + teamId + "/members/" + employeeTwoId,
                managerToken, null).statusCode());
        assertEquals(201, send("POST", "/api/v1/teams/" + teamId + "/members/" + employeeTwoId,
                adminToken, null).statusCode());
        assertEquals(409, send("POST", "/api/v1/teams/" + teamId + "/members/" + employeeTwoId,
                adminToken, null).statusCode());
        assertEquals(403, send("DELETE", "/api/v1/teams/" + teamId + "/members/" + employeeTwoId,
                managerToken, null).statusCode());
        assertEquals(204, send("DELETE", "/api/v1/teams/" + teamId + "/members/" + employeeTwoId,
                adminToken, null).statusCode());
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT count(*) FROM team_members WHERE team_id = ? AND employee_id = ? AND removed_at IS NOT NULL",
                Integer.class, UUID.fromString(teamId), UUID.fromString(employeeTwoId)));

        assertEquals(201, send("POST", "/api/v1/projects/" + projectId + "/members/" + employeeOneId,
                managerToken, null).statusCode());
        assertEquals(409, send("POST", "/api/v1/projects/" + projectId + "/members/" + employeeOneId,
                managerToken, null).statusCode());
        assertTrue(send("GET", "/api/v1/projects/" + projectId + "/members", managerToken, null)
                .body().contains("EMP-001"));
        assertEquals(200, send("GET", "/api/v1/projects/" + projectId,
                employeeToken, null).statusCode());
        assertEquals(404, send("GET", "/api/v1/projects/" + projectId,
                otherEmployeeToken, null).statusCode());

        HttpResponse<String> projectPage = send("GET",
                "/api/v1/projects?q=Core&managerId=" + manager.id() + "&size=1", adminToken, null);
        assertEquals(200, projectPage.statusCode());
        assertTrue(projectPage.body().contains("\"totalElements\":1"));

        assertEquals(204, send("PATCH", "/api/v1/employees/" + employeeTwoId + "/deactivate",
                adminToken, null).statusCode());
        assertEquals(409, send("POST", "/api/v1/projects/" + projectId + "/members/" + employeeTwoId,
                managerToken, null).statusCode());

        assertEquals(409, send("POST", "/api/v1/projects/" + projectId + "/teams/" + teamId,
                managerToken, null).statusCode());
        assertEquals(204, send("DELETE", "/api/v1/projects/" + projectId + "/teams/" + teamId,
                managerToken, null).statusCode());
        assertTrue(send("GET", "/api/v1/projects/" + projectId + "/members", managerToken, null)
                .body().contains("EMP-001"));

        assertEquals(204, send("DELETE", "/api/v1/projects/" + projectId + "/members/" + employeeOneId,
                managerToken, null).statusCode());
        assertEquals(404, send("GET", "/api/v1/projects/" + projectId,
                employeeToken, null).statusCode());

        assertEquals(200, send("PATCH", "/api/v1/projects/" + projectId + "/status",
                managerToken, "{\"status\":\"ON_HOLD\"}").statusCode());
        assertEquals(204, send("PATCH", "/api/v1/projects/" + projectId + "/archive",
                managerToken, null).statusCode());
        assertEquals(409, send("POST", "/api/v1/projects/" + projectId + "/members/" + employeeOneId,
                managerToken, null).statusCode());
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT count(*) FROM projects WHERE id = ? AND archived_at IS NOT NULL",
                Integer.class, UUID.fromString(projectId)));
    }

    private Account createAccount(Role role) {
        String email = UUID.randomUUID() + "@integration.test";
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

    private String employeeJson(String code, String name, UUID userId) {
        String accountField = userId == null ? "" : ",\"userId\":\"" + userId + "\"";
        return "{\"employeeCode\":\"" + code + "\",\"fullName\":\"" + name
                + "\",\"department\":\"Engineering\",\"designation\":\"Engineer\""
                + accountField + "}";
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

package com.cpms.cpms_backend.notification.integration;

import com.cpms.cpms_backend.config.AbstractIntegrationTest;
import com.cpms.cpms_backend.user.enums.Role;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class NotificationActivityIntegrationTest extends AbstractIntegrationTest {

    private static final String PASSWORD = "Integration-test-Password1!";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    @Test
    void notificationEndpointsAreRecipientScoped() throws Exception {
        Account recipient = createAccount(Role.EMPLOYEE);
        Account otherRecipient = createAccount(Role.EMPLOYEE);
        String recipientToken = login(recipient.email());
        String otherToken = login(otherRecipient.email());
        UUID recipientNotificationId = insertNotification(recipient, "Recipient-only notification");
        insertNotification(otherRecipient, "Other-only notification");

        HttpResponse<String> list = send("GET", "/api/v1/notifications?unreadOnly=true&size=100", recipientToken, null);
        assertEquals(200, list.statusCode());
        assertTrue(list.body().contains("Recipient-only notification"));
        assertFalse(list.body().contains("Other-only notification"));
        assertTrue(list.body().contains("\"totalElements\":1"));

        HttpResponse<String> unreadCount = send("GET", "/api/v1/notifications/unread-count", recipientToken, null);
        assertEquals(200, unreadCount.statusCode());
        assertTrue(unreadCount.body().contains("\"unreadCount\":1"));

        HttpResponse<String> crossUserRead = send("PATCH",
                "/api/v1/notifications/" + recipientNotificationId + "/read", otherToken, null);
        assertEquals(404, crossUserRead.statusCode());
        assertEquals(Boolean.FALSE, jdbcTemplate.queryForObject(
                "SELECT is_read FROM notifications WHERE id = ?", Boolean.class, recipientNotificationId));

        HttpResponse<String> markRead = send("PATCH",
                "/api/v1/notifications/" + recipientNotificationId + "/read", recipientToken, null);
        assertEquals(200, markRead.statusCode());
        assertTrue(markRead.body().contains("\"read\":true"));
        assertEquals(Boolean.TRUE, jdbcTemplate.queryForObject(
                "SELECT read_at IS NOT NULL FROM notifications WHERE id = ?", Boolean.class,
                recipientNotificationId));

        insertNotification(recipient, "Second recipient notification");
        HttpResponse<String> markAllRead = send("PATCH", "/api/v1/notifications/read-all", recipientToken, null);
        assertEquals(200, markAllRead.statusCode());
        assertTrue(markAllRead.body().contains("\"updatedCount\":1"));
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM notifications WHERE recipient_user_id = ? AND is_read = FALSE",
                Integer.class, recipient.id()));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM notifications WHERE recipient_user_id = ? AND is_read = FALSE",
                Integer.class, otherRecipient.id()));

        HttpResponse<String> emptyUnreadList = send("GET",
                "/api/v1/notifications?unreadOnly=true", recipientToken, null);
        assertEquals(200, emptyUnreadList.statusCode());
        assertTrue(emptyUnreadList.body().contains("\"totalElements\":0"));
    }

    @Test
    void activityFeedRequiresProjectVisibilityAndExcludesCredentials() throws Exception {
        Account manager = createAccount(Role.PROJECT_MANAGER);
        Account otherManager = createAccount(Role.PROJECT_MANAGER);
        String managerToken = login(manager.email());
        String otherManagerToken = login(otherManager.email());
        String projectCode = "AUD-" + UUID.randomUUID().toString().substring(0, 8);
        String projectRequest = "{\"projectCode\":\"" + projectCode
                + "\",\"name\":\"Activity audit project\",\"managerId\":\"" + manager.id() + "\"}";

        HttpResponse<String> createProject = send("POST", "/api/v1/projects", managerToken, projectRequest);
        assertEquals(201, createProject.statusCode(), createProject.body());
        String projectId = valueFrom(createProject.body(), "id");

        HttpResponse<String> activity = send("GET",
                "/api/v1/projects/" + projectId + "/activity", managerToken, null);
        assertEquals(200, activity.statusCode());
        assertTrue(activity.body().contains("\"actorUserId\":\"" + manager.id() + "\""));
        assertTrue(activity.body().contains("\"action\":\"PROJECT_CREATED\""));
        assertTrue(activity.body().contains("\"targetType\":\"PROJECT\""));
        assertTrue(activity.body().contains("\"targetId\":\"" + projectId + "\""));
        assertTrue(activity.body().contains("\"projectId\":\"" + projectId + "\""));
        assertTrue(activity.body().contains("\"createdAt\":"));
        assertFalse(activity.body().toLowerCase().contains("password"));
        assertFalse(activity.body().toLowerCase().contains("accesstoken"));
        assertEquals(Boolean.TRUE, jdbcTemplate.queryForObject(
                "SELECT created_at IS NOT NULL FROM activity_logs WHERE target_id = ?", Boolean.class,
                UUID.fromString(projectId)));

        HttpResponse<String> crossProjectActivity = send("GET",
                "/api/v1/projects/" + projectId + "/activity", otherManagerToken, null);
        assertEquals(404, crossProjectActivity.statusCode());
    }

    private UUID insertNotification(Account recipient, String title) {
        UUID id = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO notifications (id, recipient_user_id, type, title, message, resource_type, resource_id)
                VALUES (?, ?, 'TASK_ASSIGNED', ?, 'Integration test notification', 'TASK', ?)
                """, id, recipient.id(), title, UUID.randomUUID());
        return id;
    }

    private Account createAccount(Role role) {
        String email = UUID.randomUUID() + "@integration.test";
        UUID id = jdbcTemplate.queryForObject("""
                INSERT INTO users (email, password_hash, role, is_active)
                VALUES (?, ?, ?, TRUE)
                RETURNING id
                """, UUID.class, email, passwordEncoder.encode(PASSWORD), role.name());
        return new Account(id, email);
    }

    private String login(String email) throws Exception {
        String request = "{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}";
        HttpResponse<String> response = send("POST", "/api/v1/auth/login", null, request);
        assertEquals(200, response.statusCode(), response.body());
        return valueFrom(response.body(), "accessToken");
    }

    private HttpResponse<String> send(String method, String path, String token, String body) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        if (body != null) {
            request.header("Content-Type", "application/json");
            request.method(method, HttpRequest.BodyPublishers.ofString(body));
        } else {
            request.method(method, HttpRequest.BodyPublishers.noBody());
        }
        return httpClient.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private String valueFrom(String json, String key) {
        Matcher matcher = Pattern.compile("\\\"" + Pattern.quote(key) + "\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"")
                .matcher(json);
        if (!matcher.find()) {
            throw new AssertionError("Missing JSON field: " + key + " in " + json);
        }
        return matcher.group(1);
    }

    private record Account(UUID id, String email) {
    }
}

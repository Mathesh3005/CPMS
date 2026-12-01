package com.cpms.cpms_backend.auth.integration;

import com.cpms.cpms_backend.config.AbstractIntegrationTest;
import com.cpms.cpms_backend.auth.security.JwtService;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
import com.cpms.cpms_backend.user.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Base64;
import java.util.Date;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.SecretKey;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class JwtAuthenticationIntegrationTest extends AbstractIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private JwtService jwtService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    private User activeUser;

    private String baseUrl() {
        return "http://localhost:" + port + "/test/protected";
    }

    private HttpResponse<String> sendRequest(String token) throws Exception {
        return sendRequest("/test/protected", token);
    }

    private HttpResponse<String> sendRequest(
            String path,
            String token
    ) throws Exception {

        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path))
                .GET();

        if (token != null) {
            requestBuilder.header(
                    HttpHeaders.AUTHORIZATION,
                    "Bearer " + token
            );
        }

        return httpClient.send(
                requestBuilder.build(),
                HttpResponse.BodyHandlers.ofString()
        );
    }

    private HttpResponse<String> sendLoginRequest(
            String email,
            String password
    ) throws Exception {
        String requestBody = """
                {"email":"%s","password":"%s"}
                """.formatted(email, password);
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/api/v1/auth/login"))
                .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .build();
        return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> sendLoginRequest(String requestBody)
            throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/api/v1/auth/login"))
                .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .build();
        return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
    }

    @BeforeEach
    void setUp() {

        userRepository.deleteAll();

        activeUser = createUser("jwt.test@cpms.com", Role.ADMIN);
        activeUser = userRepository.save(activeUser);
    }

    private User createUser(String email, Role role) {

        try {
            var constructor = User.class.getDeclaredConstructor();
            constructor.setAccessible(true);

            User user = constructor.newInstance();

            user.setEmail(email);
            user.setPasswordHash(
                    passwordEncoder.encode("Password123!")
            );
            user.setRole(role);
            user.setActive(true);

            return user;

        } catch (ReflectiveOperationException exception) {
            throw new IllegalStateException(
                    "Unable to create test user",
                    exception
            );
        }
    }

    @Test
    void shouldRejectRequestWithoutToken() throws Exception {

        HttpResponse<String> response = sendRequest(null);

        assertEquals(401, response.statusCode());
    }

    @Test
    void shouldRejectMalformedToken() throws Exception {
        HttpResponse<String> response = sendRequest("not-a-jwt");

        assertEquals(401, response.statusCode());
        assertTrue(response.body().contains("Invalid or expired access token"));
    }

    @Test
    void shouldAllowRequestWithValidToken() throws Exception {

        String token = jwtService.generateToken(
                activeUser.getEmail(),
                activeUser.getRole().name()
        );

        HttpResponse<String> response = sendRequest(token);

        assertEquals(200, response.statusCode());
        assertEquals("Authenticated", response.body());
    }

    @Test
    void shouldRejectTamperedToken() throws Exception {

        String token = jwtService.generateToken(
                activeUser.getEmail(),
                activeUser.getRole().name()
        );

        String tamperedToken = token + "invalid";

        HttpResponse<String> response = sendRequest(tamperedToken);

        assertEquals(401, response.statusCode());
    }

    @Test
    void shouldRejectExpiredToken() throws Exception {
        String token = createSignedToken(
                activeUser.getEmail(),
                "ADMIN",
                "access",
                new Date(System.currentTimeMillis() - 60000)
        );

        HttpResponse<String> response = sendRequest(token);

        assertEquals(401, response.statusCode());
    }

    @Test
    void shouldRejectWrongTokenType() throws Exception {
        String token = createSignedToken(
                activeUser.getEmail(),
                "ADMIN",
                "refresh",
                new Date(System.currentTimeMillis() + 900000)
        );

        HttpResponse<String> response = sendRequest(token);

        assertEquals(401, response.statusCode());
    }

    @Test
    void shouldRejectTokenForUnknownSubject() throws Exception {
        String token = jwtService.generateToken(
                "unknown@cpms.com",
                "ADMIN"
        );

        HttpResponse<String> response = sendRequest(token);

        assertEquals(401, response.statusCode());
    }

    @Test
    void shouldRejectInactiveUser() throws Exception {

        activeUser.setActive(false);
        userRepository.save(activeUser);

        String token = jwtService.generateToken(
                activeUser.getEmail(),
                activeUser.getRole().name()
        );

        HttpResponse<String> response = sendRequest(token);

        assertEquals(401, response.statusCode());
    }

    @Test
    void shouldReturnForbiddenWhenDatabaseRoleIsInsufficient()
            throws Exception {
        User employee = userRepository.save(
                createUser("employee@cpms.com", Role.EMPLOYEE)
        );
        String token = jwtService.generateToken(
                employee.getEmail(),
                "ADMIN"
        );

        HttpResponse<String> response = sendRequest("/test/admin", token);

        assertEquals(403, response.statusCode());
        assertTrue(response.body().contains("do not have permission"));
    }

    @Test
    void shouldLoginWithValidCredentials() throws Exception {
        HttpResponse<String> response = sendLoginRequest(
                " JWT.TEST@CPMS.COM ",
                "Password123!"
        );

        assertEquals(200, response.statusCode());
        assertTrue(response.body().contains("\"tokenType\":\"Bearer\""));
        assertTrue(response.body().contains("\"expiresIn\":900000"));
        assertTrue(response.body().contains("\"id\":\"" + activeUser.getId() + "\""));
        assertTrue(response.body().contains("\"email\":\"jwt.test@cpms.com\""));
        assertTrue(response.body().contains("\"role\":\"ADMIN\""));
        assertFalse(response.body().contains("passwordHash"));
        assertFalse(response.body().contains("Password123!"));

        Matcher tokenMatcher = Pattern.compile("\"accessToken\":\"([^\"]+)\"")
                .matcher(response.body());
        assertTrue(tokenMatcher.find(), "Login response should contain an access token");
        HttpResponse<String> protectedResponse = sendRequest(tokenMatcher.group(1));
        assertEquals(200, protectedResponse.statusCode());

        User updatedUser = userRepository.findById(activeUser.getId()).orElseThrow();
        assertNotNull(updatedUser.getLastLoginAt());
    }

    @Test
    void shouldRejectInvalidLoginCredentials() throws Exception {
        HttpResponse<String> response = sendLoginRequest(
                "jwt.test@cpms.com",
                "incorrect-password"
        );

        assertEquals(401, response.statusCode());
        assertFalse(response.body().contains("incorrect-password"));
    }

    @Test
    void shouldRejectUnknownEmailWithoutRevealingAccountExistence() throws Exception {
        HttpResponse<String> response = sendLoginRequest(
                "unknown@cpms.com",
                "Password123!"
        );

        assertEquals(401, response.statusCode());
        assertTrue(response.body().contains("Invalid email or password"));
    }

    @Test
    void shouldRejectInactiveUserLogin() throws Exception {
        activeUser.setActive(false);
        userRepository.save(activeUser);

        HttpResponse<String> response = sendLoginRequest(
                "jwt.test@cpms.com",
                "Password123!"
        );

        assertEquals(401, response.statusCode());
        assertTrue(response.body().contains("Invalid email or password"));
    }

    @Test
    void shouldRejectMalformedLoginRequest() throws Exception {
        HttpResponse<String> response = sendLoginRequest("{not-json");

        assertEquals(400, response.statusCode());
        assertTrue(response.body().contains("Invalid request body"));
    }

    @Test
    void shouldExposeOpenApiDocumentAndSwaggerUi() throws Exception {
        HttpResponse<String> openApiResponse = sendRequest("/v3/api-docs", null);
        HttpResponse<String> swaggerUiResponse = sendRequest(
                "/swagger-ui/index.html",
                null
        );

        assertEquals(200, openApiResponse.statusCode());
        assertTrue(openApiResponse.body().contains("bearerAuth"));
        assertTrue(openApiResponse.body().contains("/api/v1/auth/login"));
        JsonNode openApi = objectMapper.readTree(openApiResponse.body());
        assertTrue(openApi.path("paths").path("/api/v1/employees").path("post")
                .path("responses").has("201"));
        assertEquals(200, swaggerUiResponse.statusCode());
        assertTrue(swaggerUiResponse.body().contains("swagger-ui"));
    }

    @Test
    void shouldAllowConfiguredCorsPreflight() throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl()))
                .header("Origin", "http://localhost:4200")
                .header("Access-Control-Request-Method", "GET")
                .header("Access-Control-Request-Headers", "authorization")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
                .build();

        HttpResponse<String> response = httpClient.send(
                request,
                HttpResponse.BodyHandlers.ofString()
        );

        assertEquals(200, response.statusCode());
        assertEquals(
                "http://localhost:4200",
                response.headers().firstValue("Access-Control-Allow-Origin")
                        .orElseThrow()
        );
    }

    private String createSignedToken(
            String email,
            String role,
            String tokenType,
            Date expiration
    ) {
        SecretKey key = Keys.hmacShaKeyFor(
                Base64.getDecoder().decode(TEST_JWT_SECRET)
        );
        Date issuedAt = new Date(System.currentTimeMillis() - 120000);

        return Jwts.builder()
                .subject(email)
                .claim("role", role)
                .claim("token_type", tokenType)
                .issuedAt(issuedAt)
                .expiration(expiration)
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class ProtectedEndpointConfiguration {

        @Bean
        TestProtectedController testProtectedController() {
            return new TestProtectedController();
        }
    }

    @RestController
    static class TestProtectedController {

        @GetMapping("/test/protected")
        public String protectedEndpoint() {
            return "Authenticated";
        }

        @PreAuthorize("hasRole('ADMIN')")
        @GetMapping("/test/admin")
        public String adminEndpoint() {
            return "Admin";
        }
    }
}
package com.cpms.cpms_backend.config;

import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;

@ActiveProfiles("test")
public abstract class AbstractIntegrationTest {

    protected static final String TEST_JWT_SECRET =
            "Y3Btc190ZXN0X2p3dF9zZWNyZXRfa2V5XzMyX2J5dGVzX2xvbmc=";

    protected static final PostgreSQLContainer<?> postgres =
            new PostgreSQLContainer<>("postgres:18.6-alpine")
                    .withDatabaseName("cpms_test")
                    .withUsername("test")
                    .withPassword("test");

    static {
        postgres.start();
    }

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {

        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);

        registry.add("app.jwt.secret", () -> TEST_JWT_SECRET);
        registry.add("app.jwt.expiration-ms", () -> 900000L);
    }
}
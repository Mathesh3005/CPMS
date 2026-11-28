package com.cpms.cpms_backend.config;

import org.junit.jupiter.api.Test;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Locale;
import java.util.UUID;

@SpringBootTest
class DatabaseIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private Flyway flyway;

    @Test
    void shouldLoadApplicationContextWithTestDatabase() {
        assertEquals(1, jdbcTemplate.queryForObject("SELECT 1", Integer.class));
        assertTrue(flyway.info().applied().length >= 8);
        assertEquals(0, flyway.info().pending().length);
    }

    @Test
    void activityLogsAreAppendOnlyAtDatabaseLevel() {
        UUID id = UUID.randomUUID();
        UUID targetId = UUID.randomUUID();
        jdbcTemplate.update("INSERT INTO activity_logs (id, action, target_type, target_id) VALUES (?, ?, ?, ?)",
                id, "TEST_EVENT", "PROJECT", targetId);

        assertThrows(DataAccessException.class, () -> jdbcTemplate.update(
                "UPDATE activity_logs SET action = ? WHERE id = ?", "TAMPERED_EVENT", id));
        assertThrows(DataAccessException.class,
                () -> jdbcTemplate.update("DELETE FROM activity_logs WHERE id = ?", id));
        assertThrows(DataAccessException.class, () -> jdbcTemplate.execute("TRUNCATE TABLE activity_logs"));
        assertEquals("TEST_EVENT", jdbcTemplate.queryForObject(
                "SELECT action FROM activity_logs WHERE id = ?", String.class, id));
    }

    @Test
    void teamNamesAreCaseInsensitiveUniqueAtDatabaseLevel() {
        String teamName = "Case-check-" + UUID.randomUUID();
        jdbcTemplate.update("INSERT INTO teams (name) VALUES (?)", teamName);

        assertThrows(DataAccessException.class, () -> jdbcTemplate.update(
                "INSERT INTO teams (name) VALUES (?)", teamName.toLowerCase(Locale.ROOT)));
    }
}
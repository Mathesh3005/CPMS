package com.cpms.cpms_backend.auth.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Base64;
import java.util.Date;

import javax.crypto.SecretKey;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private JwtService jwtService;

    private static final String SECRET =
            Base64.getEncoder().encodeToString(
                    "CPMS-Test-Secret-Key-Must-Be-At-Least-32-Bytes!"
                            .getBytes()
            );

    private static final long EXPIRATION = 900000;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(SECRET, EXPIRATION);
    }

    @Test
    void shouldGenerateValidToken() {
        String token = jwtService.generateToken(
                "admin@cpms.com",
                "ADMIN"
        );

        assertNotNull(token);
        assertFalse(token.isBlank());
    }

    @Test
    void shouldExtractUsername() {
        String token = jwtService.generateToken(
                "admin@cpms.com",
                "ADMIN"
        );

        assertEquals(
                "admin@cpms.com",
                jwtService.extractUsername(token)
        );
    }

    @Test
    void shouldExtractRole() {
        String token = jwtService.generateToken(
                "admin@cpms.com",
                "ADMIN"
        );

        assertEquals(
                "ADMIN",
                jwtService.extractRole(token)
        );
    }

    @Test
    void shouldValidateCorrectToken() {
        String token = jwtService.generateToken(
                "admin@cpms.com",
                "ADMIN"
        );

        assertTrue(
                jwtService.isTokenValid(token, "admin@cpms.com")
        );
    }

    @Test
    void shouldRejectTokenForDifferentUsername() {
        String token = jwtService.generateToken(
                "admin@cpms.com",
                "ADMIN"
        );

        assertFalse(
                jwtService.isTokenValid(token, "employee@cpms.com")
        );
    }

    @Test
    void shouldRejectExpiredToken() {
        SecretKey key = Keys.hmacShaKeyFor(
                Base64.getDecoder().decode(SECRET)
        );

        Date now = new Date();
        Date expiredDate = new Date(now.getTime() - 60000);

        String expiredToken = Jwts.builder()
                .subject("admin@cpms.com")
                .claim("role", "ADMIN")
                .issuedAt(new Date(now.getTime() - 120000))
                .expiration(expiredDate)
                .signWith(key)
                .compact();

        assertFalse(
                jwtService.isTokenValid(
                        expiredToken,
                        "admin@cpms.com"
                )
        );
    }

    @Test
    void shouldRejectTokenWithInvalidSignature() {
        byte[] differentKeyBytes = new byte[32];

        java.util.Arrays.fill(differentKeyBytes, (byte) 1);

        SecretKey differentKey =
                Keys.hmacShaKeyFor(differentKeyBytes);

        String invalidToken = Jwts.builder()
                .subject("admin@cpms.com")
                .claim("role", "ADMIN")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 900000))
                .signWith(differentKey)
                .compact();

        assertFalse(
                jwtService.isTokenValid(
                        invalidToken,
                        "admin@cpms.com"
                )
        );
    }

    @Test
    void shouldRejectMalformedToken() {
        assertFalse(
                jwtService.isTokenValid(
                        "this-is-not-a-jwt",
                        "admin@cpms.com"
                )
        );
    }

    @Test
    void shouldRejectTokenWithWrongType() {
        SecretKey key = Keys.hmacShaKeyFor(
                Base64.getDecoder().decode(SECRET)
        );
        Date now = new Date();
        String token = Jwts.builder()
                .subject("admin@cpms.com")
                .claim("role", "ADMIN")
                .claim("token_type", "refresh")
                .issuedAt(now)
                .expiration(new Date(now.getTime() + EXPIRATION))
                .signWith(key, Jwts.SIG.HS256)
                .compact();

        assertFalse(jwtService.isTokenValid(token, "admin@cpms.com"));
    }

    @Test
    void shouldRejectTokenSignedWithUnsupportedAlgorithm() {
        byte[] keyBytes = new byte[64];
        java.util.Arrays.fill(keyBytes, (byte) 7);
        SecretKey key = Keys.hmacShaKeyFor(keyBytes);
        Date now = new Date();
        String token = Jwts.builder()
                .subject("admin@cpms.com")
                .claim("role", "ADMIN")
                .claim("token_type", "access")
                .issuedAt(now)
                .expiration(new Date(now.getTime() + EXPIRATION))
                .signWith(key, Jwts.SIG.HS512)
                .compact();
        JwtService serviceWithLongKey = new JwtService(
                Base64.getEncoder().encodeToString(keyBytes),
                EXPIRATION
        );

        assertFalse(serviceWithLongKey.isTokenValid(token, "admin@cpms.com"));
    }

    @Test
    void shouldRejectInvalidBase64Secret() {
        assertThrows(
                IllegalStateException.class,
                () -> new JwtService("not-base64!", EXPIRATION)
        );
    }

    @Test
    void shouldRejectSecretShorterThanThirtyTwoBytes() {
        String shortSecret = Base64.getEncoder().encodeToString(
                "too-short".getBytes()
        );

        assertThrows(
                IllegalStateException.class,
                () -> new JwtService(shortSecret, EXPIRATION)
        );
    }
}
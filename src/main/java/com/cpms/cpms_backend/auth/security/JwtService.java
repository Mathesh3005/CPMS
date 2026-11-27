package com.cpms.cpms_backend.auth.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.util.Base64;
import java.util.Date;
import java.util.Locale;

@Service
public class JwtService {

    private static final String TOKEN_TYPE = "access";
    private static final String TOKEN_TYPE_CLAIM = "token_type";

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expirationMs
    ) {
        byte[] keyBytes;

        try {
            keyBytes = Base64.getDecoder().decode(secret);
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException(
                    "JWT secret must be a valid Base64-encoded value",
                    exception
            );
        }

        if (keyBytes.length < 32) {
            throw new IllegalStateException(
                    "JWT secret must contain at least 32 bytes"
            );
        }

        if (expirationMs <= 0) {
            throw new IllegalStateException(
                    "JWT expiration must be greater than zero"
            );
        }

        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = expirationMs;
    }

    public String generateToken(String email, String role) {

        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Email cannot be empty");
        }

        if (role == null || role.isBlank()) {
            throw new IllegalArgumentException("Role cannot be empty");
        }

        Date now = new Date();
        Date expiration = new Date(now.getTime() + expirationMs);

        return Jwts.builder()
                .subject(email.trim().toLowerCase(Locale.ROOT))
                .claim("role", role)
                .claim(TOKEN_TYPE_CLAIM, TOKEN_TYPE)
                .issuedAt(now)
                .expiration(expiration)
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
    }

    public String extractUsername(String token) {
        return extractAllClaims(token).getSubject();
    }

    public String extractRole(String token) {
        return extractAllClaims(token).get("role", String.class);
    }

    public boolean isTokenValid(String token, String email) {

        if (token == null || token.isBlank()
                || email == null || email.isBlank()) {
            return false;
        }

        try {
            Claims claims = extractAllClaims(token);

            String subject = claims.getSubject();
            Date expiration = claims.getExpiration();
            String tokenType = claims.get(TOKEN_TYPE_CLAIM, String.class);

            return subject != null
                    && !subject.isBlank()
                    && normalizeEmail(subject).equals(normalizeEmail(email))
                    && expiration != null
                    && expiration.after(new Date())
                    && TOKEN_TYPE.equals(tokenType);

        } catch (JwtException | IllegalArgumentException exception) {
            return false;
        }
    }

    private Claims extractAllClaims(String token) {
        var signedClaims = Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token);

        if (!"HS256".equals(signedClaims.getHeader().getAlgorithm())) {
            throw new IllegalArgumentException("Unsupported JWT signing algorithm");
        }

        return signedClaims.getPayload();
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}

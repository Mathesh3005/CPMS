package com.cpms.cpms_backend.auth.service;

import com.cpms.cpms_backend.auth.dto.LoginRequest;
import com.cpms.cpms_backend.auth.dto.LoginResponse;
import com.cpms.cpms_backend.auth.dto.UserResponse;
import com.cpms.cpms_backend.auth.security.JwtService;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final long expirationMs;

    public AuthService(
            AuthenticationManager authenticationManager,
            UserRepository userRepository,
            JwtService jwtService,
            @Value("${app.jwt.expiration-ms}") long expirationMs
    ) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.expirationMs = expirationMs;
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        email,
                        request.password()
                )
        );

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new BadCredentialsException("Invalid email or password")
                );

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new DisabledException("User account is disabled");
        }

        String token = jwtService.generateToken(
                user.getEmail(),
                user.getRole().name()
        );

        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        UserResponse userResponse = new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getRole().name()
        );

        return new LoginResponse(
                token,
                "Bearer",
                expirationMs,
                userResponse
        );
    }
}
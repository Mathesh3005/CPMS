package com.cpms.cpms_backend.auth.service;

import com.cpms.cpms_backend.auth.dto.LoginRequest;
import com.cpms.cpms_backend.auth.dto.LoginResponse;
import com.cpms.cpms_backend.auth.security.JwtService;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
import com.cpms.cpms_backend.user.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtService jwtService;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                authenticationManager,
                userRepository,
                jwtService,
                900000L
        );
    }

    @Test
    void shouldLoginSuccessfully() {

        User user = mock(User.class);

        when(user.getEmail()).thenReturn("admin@cpms.com");
        when(user.getId()).thenReturn(java.util.UUID.randomUUID());
        when(user.getRole()).thenReturn(Role.ADMIN);
        when(user.getActive()).thenReturn(true);

        when(userRepository.findByEmail("admin@cpms.com"))
                .thenReturn(Optional.of(user));

        when(jwtService.generateToken("admin@cpms.com", "ADMIN"))
                .thenReturn("test-jwt-token");

        LoginResponse response = authService.login(
                new LoginRequest("admin@cpms.com", "password123")
        );

        assertNotNull(response);
        assertEquals("test-jwt-token", response.accessToken());
        assertEquals("Bearer", response.tokenType());
        assertEquals(900000L, response.expiresIn());
        assertEquals("admin@cpms.com", response.user().email());
        assertEquals("ADMIN", response.user().role());

        verify(authenticationManager).authenticate(any(
                UsernamePasswordAuthenticationToken.class
        ));

        verify(user).setLastLoginAt(any());
        verify(userRepository).save(user);
        verify(jwtService).generateToken("admin@cpms.com", "ADMIN");
    }

    @Test
    void shouldNormalizeEmailBeforeAuthentication() {

        User user = mock(User.class);

        when(user.getEmail()).thenReturn("admin@cpms.com");
        when(user.getId()).thenReturn(java.util.UUID.randomUUID());
        when(user.getRole()).thenReturn(Role.ADMIN);
        when(user.getActive()).thenReturn(true);

        when(userRepository.findByEmail("admin@cpms.com"))
                .thenReturn(Optional.of(user));

        when(jwtService.generateToken(anyString(), anyString()))
                .thenReturn("test-jwt-token");

        authService.login(
                new LoginRequest(" ADMIN@CPMS.COM ", "password123")
        );

        verify(authenticationManager).authenticate(any(
                UsernamePasswordAuthenticationToken.class
        ));

        verify(userRepository).findByEmail("admin@cpms.com");
    }

    @Test
    void shouldRejectInvalidCredentials() {

        when(authenticationManager.authenticate(any()))
                .thenThrow(new BadCredentialsException("Invalid credentials"));

        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(
                        new LoginRequest("admin@cpms.com", "wrong-password")
                )
        );

        verify(userRepository, never()).save(any());
        verify(jwtService, never()).generateToken(anyString(), anyString());
    }

    @Test
    void shouldRejectWhenAuthenticatedUserIsMissing() {

        when(userRepository.findByEmail("admin@cpms.com"))
                .thenReturn(Optional.empty());

        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(
                        new LoginRequest("admin@cpms.com", "password123")
                )
        );

        verify(jwtService, never()).generateToken(anyString(), anyString());
    }

    @Test
    void shouldRejectInactiveUser() {

        User user = mock(User.class);

        when(user.getActive()).thenReturn(false);

        when(userRepository.findByEmail("admin@cpms.com"))
                .thenReturn(Optional.of(user));

        assertThrows(
                DisabledException.class,
                () -> authService.login(
                        new LoginRequest("admin@cpms.com", "password123")
                )
        );

        verify(jwtService, never()).generateToken(anyString(), anyString());
        verify(userRepository, never()).save(any());
    }
}
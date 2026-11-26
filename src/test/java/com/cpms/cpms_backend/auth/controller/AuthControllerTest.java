package com.cpms.cpms_backend.auth.controller;

import com.cpms.cpms_backend.auth.dto.LoginRequest;
import com.cpms.cpms_backend.auth.dto.LoginResponse;
import com.cpms.cpms_backend.auth.dto.UserResponse;
import com.cpms.cpms_backend.auth.service.AuthService;
import com.cpms.cpms_backend.auth.security.JwtService;
import com.cpms.cpms_backend.auth.security.CustomUserDetailsService;
import com.cpms.cpms_backend.exception.ApiErrorResponseWriter;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc(addFilters = false)
@WebMvcTest(AuthController.class)
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private CustomUserDetailsService userDetailsService;

    @MockitoBean
    private ApiErrorResponseWriter errorResponseWriter;

    @Test
    void shouldReturnSuccessfulLoginResponse() throws Exception {

        UserResponse user = new UserResponse(
                UUID.randomUUID(),
                "admin@cpms.com",
                "ADMIN"
        );

        LoginResponse response = new LoginResponse(
                "test-jwt-token",
                "Bearer",
                900000L,
                user
        );

        when(authService.login(any(LoginRequest.class)))
                .thenReturn(response);

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "email": "admin@cpms.com",
                                    "password": "password123"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken")
                        .value("test-jwt-token"))
                .andExpect(jsonPath("$.tokenType")
                        .value("Bearer"))
                .andExpect(jsonPath("$.expiresIn")
                        .value(900000))
                .andExpect(jsonPath("$.user.email")
                        .value("admin@cpms.com"))
                .andExpect(jsonPath("$.user.role")
                        .value("ADMIN"));
    }

    @Test
    void shouldRejectMissingEmail() throws Exception {

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                .content("""
                                {
                                    "password": "password123"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.details.email").exists());
    }

    @Test
    void shouldRejectMissingPassword() throws Exception {

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "email": "admin@cpms.com"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void shouldRejectInvalidEmail() throws Exception {

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "email": "invalid-email",
                                    "password": "password123"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }
}
package com.cpms.cpms_backend.auth.security;

import com.cpms.cpms_backend.exception.ApiErrorResponseWriter;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private CustomUserDetailsService userDetailsService;

    @Mock
    private ApiErrorResponseWriter errorResponseWriter;

    private JwtAuthenticationFilter filter;

    @BeforeEach
    void setUp() {
        filter = new JwtAuthenticationFilter(
                jwtService,
                userDetailsService,
                errorResponseWriter
        );
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void shouldRejectInvalidTokenEvenWhenAuthenticationAlreadyExists()
            throws Exception {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "existing-user",
                        "credentials",
                        java.util.List.of()
                )
        );
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer invalid-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        when(jwtService.extractUsername("invalid-token"))
                .thenReturn("admin@cpms.com");
        when(jwtService.isTokenValid("invalid-token", "admin@cpms.com"))
                .thenReturn(false);

        filter.doFilter(request, response, (servletRequest, servletResponse) -> {
            throw new AssertionError("Invalid token must not reach the request chain");
        });

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(errorResponseWriter).write(
                response,
                HttpStatus.UNAUTHORIZED,
                "Invalid or expired access token"
        );
    }

    @Test
    void shouldPropagateExceptionsFromTheDownstreamRequestChain()
            throws Exception {
        UserDetails user = User.withUsername("admin@cpms.com")
                .password("hash")
                .authorities("ROLE_ADMIN")
                .build();
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer valid-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        when(jwtService.extractUsername("valid-token"))
                .thenReturn("admin@cpms.com");
        when(jwtService.isTokenValid("valid-token", "admin@cpms.com"))
                .thenReturn(true);
        when(userDetailsService.loadUserByUsername("admin@cpms.com"))
                .thenReturn(user);

        IllegalArgumentException failure = new IllegalArgumentException("downstream failure");
        FilterChain chain = (servletRequest, servletResponse) -> {
            assertSame(
                    user,
                    SecurityContextHolder.getContext().getAuthentication().getPrincipal()
            );
            throw failure;
        };

        assertSame(failure, assertThrows(
                IllegalArgumentException.class,
                () -> filter.doFilter(request, response, chain)
        ));
    }
}

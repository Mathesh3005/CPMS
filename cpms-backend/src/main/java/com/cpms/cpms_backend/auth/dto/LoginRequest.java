package com.cpms.cpms_backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.Locale;

public record LoginRequest(

        @Schema(description = "Account email address", example = "admin@cpms.com")
        @NotBlank(message = "Email is required")
        @Email(message = "Enter a valid email address")
        @Size(max = 254, message = "Email is too long")
        String email,

        @Schema(description = "Account password", format = "password")
        @NotBlank(message = "Password is required")
        @Size(min = 1, max = 72, message = "Invalid password length")
        String password

) {
    public LoginRequest {
        if (email != null) {
            email = email.trim().toLowerCase(Locale.ROOT);
        }
    }
}
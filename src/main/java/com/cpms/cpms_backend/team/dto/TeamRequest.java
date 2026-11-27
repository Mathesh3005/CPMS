package com.cpms.cpms_backend.team.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TeamRequest(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 10000) String description
) {
}

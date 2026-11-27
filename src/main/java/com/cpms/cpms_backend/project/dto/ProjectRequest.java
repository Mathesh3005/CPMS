package com.cpms.cpms_backend.project.dto;

import com.cpms.cpms_backend.project.enums.ProjectPriority;
import com.cpms.cpms_backend.project.enums.ProjectStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record ProjectRequest(
        @NotBlank @Size(max = 40) String projectCode,
        @NotBlank @Size(max = 180) String name,
        @Size(max = 10000) String description,
        @NotNull UUID managerId,
        ProjectStatus status,
        ProjectPriority priority,
        LocalDate startDate,
        LocalDate endDate,
        @Size(max = 2048) @Pattern(regexp = "(?i)^https?://[^\\s]+$", message = "Repository URL must use HTTP or HTTPS") String repositoryUrl
) {
}

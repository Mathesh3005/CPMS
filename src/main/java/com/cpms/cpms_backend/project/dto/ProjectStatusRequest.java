package com.cpms.cpms_backend.project.dto;

import com.cpms.cpms_backend.project.enums.ProjectStatus;
import jakarta.validation.constraints.NotNull;

public record ProjectStatusRequest(@NotNull ProjectStatus status) {
}

package com.cpms.cpms_backend.task.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record TaskAssignmentRequest(@NotNull UUID employeeId) {
}

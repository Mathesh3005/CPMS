package com.cpms.cpms_backend.task.dto;

import com.cpms.cpms_backend.task.enums.TaskStatus;
import jakarta.validation.constraints.NotNull;

public record TaskStatusRequest(@NotNull TaskStatus status) {
}

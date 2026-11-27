package com.cpms.cpms_backend.task.dto;

import com.cpms.cpms_backend.task.enums.TaskPriority;
import jakarta.validation.constraints.NotNull;

public record TaskPriorityRequest(@NotNull TaskPriority priority) {
}

package com.cpms.cpms_backend.task.dto;

import com.cpms.cpms_backend.task.enums.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record TaskCreateRequest(
        @NotNull UUID projectId,
        @NotBlank @Size(max = 200) String title,
        @Size(max = 10000) String description,
        TaskPriority priority,
        LocalDate startDate,
        LocalDate dueDate
) {
}

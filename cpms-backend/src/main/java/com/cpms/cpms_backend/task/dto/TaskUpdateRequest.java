package com.cpms.cpms_backend.task.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record TaskUpdateRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 10000) String description,
        LocalDate startDate,
        LocalDate dueDate
) {
}

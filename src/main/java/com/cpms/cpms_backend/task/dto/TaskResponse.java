package com.cpms.cpms_backend.task.dto;

import com.cpms.cpms_backend.task.entity.Task;
import com.cpms.cpms_backend.task.enums.TaskPriority;
import com.cpms.cpms_backend.task.enums.TaskStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;

public record TaskResponse(
        UUID id,
        UUID projectId,
        String title,
        String description,
        UUID assigneeId,
        TaskStatus status,
        TaskPriority priority,
        LocalDate startDate,
        LocalDate dueDate,
        boolean overdue,
        Instant completedAt,
        UUID createdById,
        Instant createdAt,
        Instant updatedAt
) {
    public static TaskResponse from(Task task) {
        boolean overdue = task.getDueDate() != null
                && task.getDueDate().isBefore(LocalDate.now(ZoneOffset.UTC))
                && task.getStatus() != TaskStatus.COMPLETED;
        return new TaskResponse(
                task.getId(), task.getProject().getId(), task.getTitle(), task.getDescription(),
                task.getAssigneeId(), task.getStatus(), task.getPriority(), task.getStartDate(),
                task.getDueDate(), overdue, task.getCompletedAt(), task.getCreatedBy().getId(),
                task.getCreatedAt(), task.getUpdatedAt()
        );
    }
}

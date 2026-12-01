package com.cpms.cpms_backend.project.dto;

import com.cpms.cpms_backend.project.entity.Project;
import com.cpms.cpms_backend.project.enums.ProjectPriority;
import com.cpms.cpms_backend.project.enums.ProjectStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ProjectResponse(
        UUID id,
        String projectCode,
        String name,
        String description,
        UUID managerId,
        ProjectStatus status,
        ProjectPriority priority,
        LocalDate startDate,
        LocalDate endDate,
        String repositoryUrl,
        Instant archivedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProjectResponse from(Project project) {
        return new ProjectResponse(
                project.getId(), project.getProjectCode(), project.getName(), project.getDescription(),
                project.getManager().getId(), project.getStatus(), project.getPriority(),
                project.getStartDate(), project.getEndDate(), project.getRepositoryUrl(),
                project.getArchivedAt(), project.getCreatedAt(), project.getUpdatedAt()
        );
    }
}

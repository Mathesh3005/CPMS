package com.cpms.cpms_backend.project.dto;

import com.cpms.cpms_backend.project.entity.ProjectTeam;

import java.time.Instant;
import java.util.UUID;

public record ProjectTeamResponse(UUID teamId, String name, Instant assignedAt) {
    public static ProjectTeamResponse from(ProjectTeam assignment) {
        return new ProjectTeamResponse(
                assignment.getTeam().getId(), assignment.getTeam().getName(), assignment.getAssignedAt()
        );
    }
}

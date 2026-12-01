package com.cpms.cpms_backend.team.dto;

import com.cpms.cpms_backend.team.entity.Team;

import java.time.Instant;
import java.util.UUID;

public record TeamResponse(
        UUID id,
        String name,
        String description,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static TeamResponse from(Team team) {
        return new TeamResponse(
                team.getId(), team.getName(), team.getDescription(),
                Boolean.TRUE.equals(team.getActive()), team.getCreatedAt(), team.getUpdatedAt()
        );
    }
}

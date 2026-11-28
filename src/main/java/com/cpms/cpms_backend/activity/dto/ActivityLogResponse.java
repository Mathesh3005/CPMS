package com.cpms.cpms_backend.activity.dto;

import com.cpms.cpms_backend.activity.entity.ActivityLog;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record ActivityLogResponse(UUID id, UUID actorUserId, String action, String targetType,
                                  UUID targetId, UUID projectId, Map<String, Object> oldValues,
                                  Map<String, Object> newValues, Map<String, Object> metadata,
                                  Instant createdAt) {
    public static ActivityLogResponse from(ActivityLog log) {
        return new ActivityLogResponse(log.getId(),
                log.getActorUser() == null ? null : log.getActorUser().getId(),
                log.getAction(), log.getTargetType(), log.getTargetId(),
                log.getProject() == null ? null : log.getProject().getId(),
                log.getOldValues(), log.getNewValues(), log.getMetadata(), log.getCreatedAt());
    }
}

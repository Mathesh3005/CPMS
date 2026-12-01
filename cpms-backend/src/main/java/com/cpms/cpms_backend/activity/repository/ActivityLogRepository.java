package com.cpms.cpms_backend.activity.repository;

import com.cpms.cpms_backend.activity.entity.ActivityLog;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.UUID;

/** Append-only repository surface: no update/delete methods are exposed to application code. */
public interface ActivityLogRepository extends Repository<ActivityLog, UUID> {

    <S extends ActivityLog> S save(S entity);

    List<ActivityLog> findByProject_IdOrderByCreatedAtDesc(UUID projectId);

    List<ActivityLog> findByTargetTypeAndTargetIdOrderByCreatedAtDesc(String targetType, UUID targetId);

    List<ActivityLog> findByActorUser_IdOrderByCreatedAtDesc(UUID actorUserId);
}

package com.cpms.cpms_backend.activity.repository;

import com.cpms.cpms_backend.activity.entity.ActivityLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ActivityLogRepository
        extends JpaRepository<ActivityLog, UUID> {

    List<ActivityLog> findByProject_IdOrderByCreatedAtDesc(
            UUID projectId
    );

    List<ActivityLog> findByTargetTypeAndTargetIdOrderByCreatedAtDesc(
            String targetType,
            UUID targetId
    );

    List<ActivityLog> findByActorUser_IdOrderByCreatedAtDesc(
            UUID actorUserId
    );
}
package com.cpms.cpms_backend.notification.repository;

import com.cpms.cpms_backend.notification.entity.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    Page<Notification> findAllByRecipientUser_IdOrderByCreatedAtDesc(UUID recipientUserId, Pageable pageable);
    Page<Notification> findAllByRecipientUser_IdAndIsReadFalseOrderByCreatedAtDesc(UUID recipientUserId, Pageable pageable);
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Notification n set n.isRead = true, n.readAt = :readAt where n.recipientUser.id = :userId and n.isRead = false")
    int markAllUnreadAsRead(@Param("userId") UUID userId, @Param("readAt") Instant readAt);
    Optional<Notification> findByIdAndRecipientUser_Id(UUID notificationId, UUID recipientUserId);
    long countByRecipientUser_IdAndIsReadFalse(UUID recipientUserId);
}

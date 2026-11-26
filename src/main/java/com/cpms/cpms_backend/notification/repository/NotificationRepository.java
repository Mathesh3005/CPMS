package com.cpms.cpms_backend.notification.repository;

import com.cpms.cpms_backend.notification.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificationRepository
        extends JpaRepository<Notification, UUID> {

    List<Notification> findByRecipientUser_IdOrderByCreatedAtDesc(
            UUID recipientUserId
    );

    List<Notification> findByRecipientUser_IdAndIsReadFalseOrderByCreatedAtDesc(
            UUID recipientUserId
    );

    Optional<Notification> findByIdAndRecipientUser_Id(
            UUID notificationId,
            UUID recipientUserId
    );

    long countByRecipientUser_IdAndIsReadFalse(UUID recipientUserId);
}
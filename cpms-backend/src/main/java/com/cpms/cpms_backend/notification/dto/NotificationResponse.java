package com.cpms.cpms_backend.notification.dto;

import com.cpms.cpms_backend.notification.entity.Notification;
import com.cpms.cpms_backend.notification.enums.NotificationResourceType;

import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        String type,
        String title,
        String message,
        NotificationResourceType resourceType,
        UUID resourceId,
        boolean read,
        Instant readAt,
        Instant createdAt
) {
    public static NotificationResponse from(Notification notification) {
        return new NotificationResponse(
                notification.getId(), notification.getType(), notification.getTitle(),
                notification.getMessage(), notification.getResourceType(), notification.getResourceId(),
                notification.isRead(), notification.getReadAt(), notification.getCreatedAt()
        );
    }
}

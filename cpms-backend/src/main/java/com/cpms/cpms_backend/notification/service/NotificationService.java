package com.cpms.cpms_backend.notification.service;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.notification.dto.NotificationResponse;
import com.cpms.cpms_backend.notification.dto.UnreadCountResponse;
import com.cpms.cpms_backend.notification.entity.Notification;
import com.cpms.cpms_backend.notification.repository.NotificationRepository;
import com.cpms.cpms_backend.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class NotificationService {
    private final NotificationRepository notificationRepository;
    private final CurrentUserService currentUserService;

    public NotificationService(NotificationRepository notificationRepository, CurrentUserService currentUserService) {
        this.notificationRepository = notificationRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> list(boolean unreadOnly, int page, int size) {
        User user = currentUserService.requireCurrentUser();
        validatePage(page, size);
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Notification> result = unreadOnly
                ? notificationRepository.findAllByRecipientUser_IdAndIsReadFalseOrderByCreatedAtDesc(user.getId(), pageable)
                : notificationRepository.findAllByRecipientUser_IdOrderByCreatedAtDesc(user.getId(), pageable);
        return PageResponse.from(result, NotificationResponse::from);
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse unreadCount() {
        User user = currentUserService.requireCurrentUser();
        return new UnreadCountResponse(notificationRepository.countByRecipientUser_IdAndIsReadFalse(user.getId()));
    }

    @Transactional
    public NotificationResponse markRead(UUID notificationId) {
        User user = currentUserService.requireCurrentUser();
        Notification notification = notificationRepository.findByIdAndRecipientUser_Id(notificationId, user.getId())
                .orElseThrow(ApiException::notFound);
        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(Instant.now());
        }
        return NotificationResponse.from(notificationRepository.save(notification));
    }

    private void validatePage(int page, int size) {
        if (page < 0) throw ApiException.badRequest("Page index cannot be negative");
        if (size < 1 || size > 100) throw ApiException.badRequest("Page size must be between 1 and 100");
    }

    @Transactional
    public long markAllRead() {
        User user = currentUserService.requireCurrentUser();
        return notificationRepository.markAllUnreadAsRead(user.getId(), Instant.now());
    }
}

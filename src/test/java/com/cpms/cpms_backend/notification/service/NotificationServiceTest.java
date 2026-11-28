package com.cpms.cpms_backend.notification.service;

import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.notification.entity.Notification;
import com.cpms.cpms_backend.notification.repository.NotificationRepository;
import com.cpms.cpms_backend.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {
    @Mock private NotificationRepository notificationRepository;
    @Mock private CurrentUserService currentUserService;
    private NotificationService service;

    @BeforeEach
    void setUp() { service = new NotificationService(notificationRepository, currentUserService); }

    @Test
    void unreadCountIsScopedToCurrentUser() {
        User user = mock(User.class);
        UUID userId = UUID.randomUUID();
        when(user.getId()).thenReturn(userId);
        when(currentUserService.requireCurrentUser()).thenReturn(user);
        when(notificationRepository.countByRecipientUser_IdAndIsReadFalse(userId)).thenReturn(3L);

        assertEquals(3L, service.unreadCount().unreadCount());
        verify(notificationRepository).countByRecipientUser_IdAndIsReadFalse(userId);
    }

    @Test
    void cannotMarkAnotherUsersNotificationAsRead() {
        User user = mock(User.class);
        UUID userId = UUID.randomUUID();
        UUID notificationId = UUID.randomUUID();
        when(user.getId()).thenReturn(userId);
        when(currentUserService.requireCurrentUser()).thenReturn(user);
        when(notificationRepository.findByIdAndRecipientUser_Id(notificationId, userId)).thenReturn(Optional.empty());

        assertEquals(404, assertThrows(ApiException.class, () -> service.markRead(notificationId)).getStatus().value());
        verify(notificationRepository, never()).save(any());
    }

    @Test
    void marksOwnedNotificationReadAndSetsTimestamp() {
        User user = mock(User.class);
        UUID userId = UUID.randomUUID();
        UUID notificationId = UUID.randomUUID();
        Notification notification = new Notification();
        notification.setTitle("Task assigned");
        notification.setType("TASK_ASSIGNED");
        notification.setMessage("A task was assigned to you");
        when(user.getId()).thenReturn(userId);
        when(currentUserService.requireCurrentUser()).thenReturn(user);
        when(notificationRepository.findByIdAndRecipientUser_Id(notificationId, userId)).thenReturn(Optional.of(notification));
        when(notificationRepository.save(notification)).thenReturn(notification);

        var response = service.markRead(notificationId);

        assertTrue(response.read());
        assertNotNull(response.readAt());
        verify(notificationRepository).save(notification);
    }
}

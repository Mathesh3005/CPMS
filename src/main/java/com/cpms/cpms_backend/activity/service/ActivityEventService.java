package com.cpms.cpms_backend.activity.service;

import com.cpms.cpms_backend.activity.entity.ActivityLog;
import com.cpms.cpms_backend.activity.repository.ActivityLogRepository;
import com.cpms.cpms_backend.notification.entity.Notification;
import com.cpms.cpms_backend.notification.enums.NotificationResourceType;
import com.cpms.cpms_backend.notification.repository.NotificationRepository;
import com.cpms.cpms_backend.task.entity.Task;
import com.cpms.cpms_backend.project.entity.Project;
import java.util.UUID;
import com.cpms.cpms_backend.user.entity.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/** Writes task audit events and assignment notifications in the same transaction as the task change. */
@Service
public class ActivityEventService {
    private final ActivityLogRepository activityLogRepository;
    private final NotificationRepository notificationRepository;

    public ActivityEventService(ActivityLogRepository activityLogRepository,
                                NotificationRepository notificationRepository) {
        this.activityLogRepository = activityLogRepository;
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public void recordEntityEvent(User actor, String targetType, UUID targetId, Project project,
                                  String action, Map<String, Object> oldValues,
                                  Map<String, Object> newValues, User recipient,
                                  NotificationResourceType resourceType, String title, String message) {
        ActivityLog log = new ActivityLog();
        log.setActorUser(actor);
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setProject(project);
        log.setOldValues(oldValues);
        log.setNewValues(newValues);
        log.setMetadata(project == null ? Map.of() : Map.of("projectId", project.getId().toString()));
        activityLogRepository.save(log);

        if (recipient != null && !recipient.getId().equals(actor.getId()) && title != null && message != null) {
            Notification notification = new Notification();
            notification.setRecipientUser(recipient);
            notification.setActorUser(actor);
            notification.setType(action);
            notification.setTitle(title);
            notification.setMessage(message);
            notification.setResourceType(resourceType);
            notification.setResourceId(targetId);
            notificationRepository.save(notification);
        }
    }

    @Transactional
    public void recordTaskEvent(User actor, Task task, String action,
                                Map<String, Object> oldValues, Map<String, Object> newValues,
                                User notificationRecipient, String notificationTitle, String notificationMessage) {
        ActivityLog log = new ActivityLog();
        log.setActorUser(actor);
        log.setAction(action);
        log.setTargetType("TASK");
        log.setTargetId(task.getId());
        log.setProject(task.getProject());
        log.setOldValues(oldValues);
        log.setNewValues(newValues);
        log.setMetadata(Map.of("projectId", task.getProject().getId().toString()));
        activityLogRepository.save(log);

        if (notificationRecipient != null && !notificationRecipient.getId().equals(actor.getId())
                && notificationTitle != null && notificationMessage != null) {
            Notification notification = new Notification();
            notification.setRecipientUser(notificationRecipient);
            notification.setActorUser(actor);
            notification.setType(action);
            notification.setTitle(notificationTitle);
            notification.setMessage(notificationMessage);
            notification.setResourceType(NotificationResourceType.TASK);
            notification.setResourceId(task.getId());
            notificationRepository.save(notification);
        }
    }
}

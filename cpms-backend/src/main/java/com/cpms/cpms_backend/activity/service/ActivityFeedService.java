package com.cpms.cpms_backend.activity.service;

import com.cpms.cpms_backend.activity.dto.ActivityLogResponse;
import com.cpms.cpms_backend.activity.repository.ActivityLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;

@Service
public class ActivityFeedService {
    private final ActivityLogRepository repository;
    public ActivityFeedService(ActivityLogRepository repository) { this.repository = repository; }
    @Transactional(readOnly = true)
    public List<ActivityLogResponse> projectFeed(UUID projectId) {
        return repository.findByProject_IdOrderByCreatedAtDesc(projectId).stream()
                .map(ActivityLogResponse::from).toList();
    }
}

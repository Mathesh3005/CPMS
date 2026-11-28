package com.cpms.cpms_backend.activity.controller;

import com.cpms.cpms_backend.activity.dto.ActivityLogResponse;
import com.cpms.cpms_backend.activity.service.ActivityFeedService;
import com.cpms.cpms_backend.project.service.ProjectService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/activity")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Activity")
public class ActivityController {
    private final ProjectService projectService;
    private final ActivityFeedService activityFeedService;
    public ActivityController(ProjectService projectService, ActivityFeedService activityFeedService) {
        this.projectService = projectService; this.activityFeedService = activityFeedService;
    }
    @GetMapping
    public List<ActivityLogResponse> getProjectActivity(@PathVariable UUID projectId) {
        projectService.get(projectId); // Enforce the same project visibility rules as the project API.
        return activityFeedService.projectFeed(projectId);
    }
}

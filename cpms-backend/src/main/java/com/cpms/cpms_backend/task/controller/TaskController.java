package com.cpms.cpms_backend.task.controller;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.task.dto.TaskAssignmentRequest;
import com.cpms.cpms_backend.task.dto.TaskCreateRequest;
import com.cpms.cpms_backend.task.dto.TaskPriorityRequest;
import com.cpms.cpms_backend.task.dto.TaskResponse;
import com.cpms.cpms_backend.task.dto.TaskStatusRequest;
import com.cpms.cpms_backend.task.dto.TaskUpdateRequest;
import com.cpms.cpms_backend.task.enums.TaskPriority;
import com.cpms.cpms_backend.task.enums.TaskStatus;
import com.cpms.cpms_backend.task.service.TaskService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tasks")
@Validated
@Tag(name = "Tasks")
@SecurityRequirement(name = "bearerAuth")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a task in an accessible project")
    public TaskResponse create(@Valid @RequestBody TaskCreateRequest request) {
        return taskService.create(request);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a task by ID")
    public TaskResponse get(@PathVariable UUID id) {
        return taskService.get(id);
    }

    @GetMapping
    @Operation(summary = "List and filter tasks in accessible projects")
    public PageResponse<TaskResponse> list(
            @RequestParam(required = false) UUID projectId,
            @RequestParam(required = false) TaskStatus status,
            @RequestParam(required = false) TaskPriority priority,
            @RequestParam(required = false) UUID assigneeId,
            @RequestParam(required = false) @Size(max = 200) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
    ) {
        return taskService.search(projectId, status, priority, assigneeId, q, page, size);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update task details")
    public TaskResponse update(@PathVariable UUID id, @Valid @RequestBody TaskUpdateRequest request) {
        return taskService.update(id, request);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update task status")
    public TaskResponse updateStatus(@PathVariable UUID id, @Valid @RequestBody TaskStatusRequest request) {
        return taskService.updateStatus(id, request.status());
    }

    @PatchMapping("/{id}/priority")
    @Operation(summary = "Update task priority")
    public TaskResponse updatePriority(@PathVariable UUID id, @Valid @RequestBody TaskPriorityRequest request) {
        return taskService.updatePriority(id, request.priority());
    }

    @PutMapping("/{id}/assignee")
    @Operation(summary = "Assign a task to an active member of its project")
    public TaskResponse assign(@PathVariable UUID id, @Valid @RequestBody TaskAssignmentRequest request) {
        return taskService.assign(id, request.employeeId());
    }

    @DeleteMapping("/{id}/assignee")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Unassign a task")
    public void unassign(@PathVariable UUID id) {
        taskService.unassign(id);
    }
}

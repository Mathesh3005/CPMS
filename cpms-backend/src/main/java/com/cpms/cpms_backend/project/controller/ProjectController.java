package com.cpms.cpms_backend.project.controller;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.exception.ApiErrorResponse;
import com.cpms.cpms_backend.project.dto.ProjectMemberResponse;
import com.cpms.cpms_backend.project.dto.ProjectRequest;
import com.cpms.cpms_backend.project.dto.ProjectResponse;
import com.cpms.cpms_backend.project.dto.ProjectStatusRequest;
import com.cpms.cpms_backend.project.dto.ProjectTeamResponse;
import com.cpms.cpms_backend.project.enums.ProjectPriority;
import com.cpms.cpms_backend.project.enums.ProjectStatus;
import com.cpms.cpms_backend.project.service.ProjectService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/projects")
@Validated
@Tag(name = "Projects")
@SecurityRequirement(name = "bearerAuth")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse create(@Valid @RequestBody ProjectRequest request) {
        return projectService.create(request);
    }

    @GetMapping("/{id}")
    public ProjectResponse get(@PathVariable UUID id) {
        return projectService.get(id);
    }

    @GetMapping
    public PageResponse<ProjectResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ProjectStatus status,
            @RequestParam(required = false) ProjectPriority priority,
            @RequestParam(required = false) UUID managerId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
    ) {
        return projectService.search(q, status, priority, managerId, page, size);
    }

    @GetMapping("/search")
    public PageResponse<ProjectResponse> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ProjectStatus status,
            @RequestParam(required = false) ProjectPriority priority,
            @RequestParam(required = false) UUID managerId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
    ) {
        return projectService.search(q, status, priority, managerId, page, size);
    }

    @PutMapping("/{id}")
    public ProjectResponse update(@PathVariable UUID id, @Valid @RequestBody ProjectRequest request) {
        return projectService.update(id, request);
    }

    @PatchMapping("/{id}/archive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archive(@PathVariable UUID id) {
        projectService.archive(id);
    }

    @PatchMapping("/{id}/status")
    public ProjectResponse updateStatus(
            @PathVariable UUID id,
            @Valid @RequestBody ProjectStatusRequest request
    ) {
        return projectService.updateStatus(id, request.status());
    }

    @PostMapping("/{projectId}/members/{employeeId}")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Explicitly assign an employee to a project")
    public ProjectMemberResponse addMember(@PathVariable UUID projectId, @PathVariable UUID employeeId) {
        return projectService.addMember(projectId, employeeId);
    }

    @DeleteMapping("/{projectId}/members/{employeeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable UUID projectId, @PathVariable UUID employeeId) {
        projectService.removeMember(projectId, employeeId);
    }

    @GetMapping("/{projectId}/members")
    public List<ProjectMemberResponse> members(@PathVariable UUID projectId) {
        return projectService.members(projectId);
    }

    @PostMapping("/{projectId}/teams/{teamId}")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Assign a team without implicitly assigning its employees")
    public ProjectTeamResponse addTeam(@PathVariable UUID projectId, @PathVariable UUID teamId) {
        return projectService.addTeam(projectId, teamId);
    }

    @DeleteMapping("/{projectId}/teams/{teamId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeTeam(@PathVariable UUID projectId, @PathVariable UUID teamId) {
        projectService.removeTeam(projectId, teamId);
    }

    @GetMapping("/{projectId}/teams")
    public List<ProjectTeamResponse> teams(@PathVariable UUID projectId) {
        return projectService.teams(projectId);
    }
}

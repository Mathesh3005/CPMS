package com.cpms.cpms_backend.project.service;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.activity.service.ActivityEventService;
import com.cpms.cpms_backend.notification.enums.NotificationResourceType;
import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.project.dto.ProjectMemberResponse;
import com.cpms.cpms_backend.project.dto.ProjectRequest;
import com.cpms.cpms_backend.project.dto.ProjectResponse;
import com.cpms.cpms_backend.project.dto.ProjectTeamResponse;
import com.cpms.cpms_backend.project.entity.Project;
import com.cpms.cpms_backend.project.entity.ProjectMember;
import com.cpms.cpms_backend.project.entity.ProjectTeam;
import com.cpms.cpms_backend.project.enums.ProjectPriority;
import com.cpms.cpms_backend.project.enums.ProjectStatus;
import com.cpms.cpms_backend.project.repository.ProjectMemberRepository;
import com.cpms.cpms_backend.project.repository.ProjectRepository;
import com.cpms.cpms_backend.project.repository.ProjectTeamRepository;
import com.cpms.cpms_backend.task.repository.TaskRepository;
import com.cpms.cpms_backend.team.repository.TeamRepository;
import com.cpms.cpms_backend.team.entity.Team;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
import com.cpms.cpms_backend.user.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final ProjectTeamRepository projectTeamRepository;
    private final EmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final TeamRepository teamRepository;
    private final TaskRepository taskRepository;
    private final CurrentUserService currentUserService;
    private final ActivityEventService activityEventService;

    @Autowired
    public ProjectService(
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            ProjectTeamRepository projectTeamRepository,
            EmployeeRepository employeeRepository,
            UserRepository userRepository,
            TeamRepository teamRepository,
            TaskRepository taskRepository,
            CurrentUserService currentUserService,
            ActivityEventService activityEventService
    ) {
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.projectTeamRepository = projectTeamRepository;
        this.employeeRepository = employeeRepository;
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.taskRepository = taskRepository;
        this.currentUserService = currentUserService;
        this.activityEventService = activityEventService;
    }

    public ProjectService(ProjectRepository projectRepository, ProjectMemberRepository projectMemberRepository,
                          ProjectTeamRepository projectTeamRepository, EmployeeRepository employeeRepository,
                          UserRepository userRepository, TeamRepository teamRepository, TaskRepository taskRepository,
                          CurrentUserService currentUserService) {
        this(projectRepository, projectMemberRepository, projectTeamRepository, employeeRepository, userRepository,
                teamRepository, taskRepository, currentUserService, null);
    }

    private void record(User actor, Project project, String action, java.util.Map<String,Object> oldValues,
                        java.util.Map<String,Object> newValues, User recipient, String title, String message) {
        if (activityEventService != null) activityEventService.recordEntityEvent(actor, "PROJECT", project.getId(), project,
                action, oldValues, newValues, recipient, NotificationResourceType.PROJECT, title, message);
    }

    @Transactional
    public ProjectResponse create(ProjectRequest request) {
        User actor = currentUserService.requireCurrentUser();
        requireProjectWriter(actor);
        String code = normalizeCode(request.projectCode());
        if (projectRepository.existsByProjectCodeIgnoreCase(code)) {
            throw ApiException.conflict("Project code is already in use");
        }
        validateDates(request.startDate(), request.endDate());
        validateRepositoryUrl(request.repositoryUrl());
        User manager = resolveManager(request.managerId(), actor);

        Project project = new Project();
        project.setProjectCode(code);
        project.setName(request.name().trim());
        project.setDescription(trimToNull(request.description()));
        project.setManager(manager);
        project.setCreatedBy(actor);
        project.setStatus(request.status() == null ? ProjectStatus.PLANNING : request.status());
        project.setPriority(request.priority() == null ? ProjectPriority.MEDIUM : request.priority());
        project.setStartDate(request.startDate());
        project.setEndDate(request.endDate());
        project.setRepositoryUrl(trimToNull(request.repositoryUrl()));
        Project saved = projectRepository.save(project);
        record(actor, saved, "PROJECT_CREATED", null, java.util.Map.of("name", saved.getName(), "projectCode", saved.getProjectCode()),
                manager, "Added to project", "You are the manager of " + saved.getName());
        return ProjectResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public ProjectResponse get(UUID id) {
        User actor = currentUserService.requireCurrentUser();
        return ProjectResponse.from(findAccessibleProject(id, actor));
    }

    @Transactional(readOnly = true)
    public PageResponse<ProjectResponse> search(
            String query,
            ProjectStatus status,
            ProjectPriority priority,
            UUID managerId,
            int page,
            int size
    ) {
        User actor = currentUserService.requireCurrentUser();
        Set<UUID> visibleProjectIds = null;
        if (actor.getRole() == Role.EMPLOYEE) {
            Employee employee = employeeRepository.findByUserId(actor.getId())
                    .filter(value -> value.getEmploymentStatus() == EmploymentStatus.ACTIVE)
                    .orElse(null);
            visibleProjectIds = employee == null ? Set.of()
                    : projectMemberRepository.findByEmployee_Id(employee.getId()).stream()
                            .map(member -> member.getProject().getId()).collect(Collectors.toSet());
        } else if (actor.getRole() == Role.PROJECT_MANAGER) {
            managerId = actor.getId();
        } else if (actor.getRole() != Role.ADMIN) {
            throw ApiException.forbidden();
        }

        Set<UUID> ids = visibleProjectIds;
        UUID scopedManagerId = managerId;
        Specification<Project> specification = (root, criteriaQuery, builder) -> {
            var predicates = new ArrayList<Predicate>();
            predicates.add(builder.isNull(root.get("archivedAt")));
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("name")), pattern),
                        builder.like(builder.lower(root.get("projectCode")), pattern),
                        builder.like(builder.lower(root.get("description")), pattern)
                ));
            }
            if (status != null) {
                predicates.add(builder.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(builder.equal(root.get("priority"), priority));
            }
            if (scopedManagerId != null) {
                predicates.add(builder.equal(root.get("manager").get("id"), scopedManagerId));
            }
            if (ids != null) {
                predicates.add(ids.isEmpty() ? builder.disjunction() : root.get("id").in(ids));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };

        var results = projectRepository.findAll(
                specification,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return PageResponse.from(results, ProjectResponse::from);
    }

    @Transactional
    public ProjectResponse update(UUID id, ProjectRequest request) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(id, actor);
        requireManagerOrAdmin(actor, project);
        ensureActiveProject(project);
        String oldName = project.getName();
        String oldCode = project.getProjectCode();
        String code = normalizeCode(request.projectCode());
        if (!project.getProjectCode().equalsIgnoreCase(code)
                && projectRepository.existsByProjectCodeIgnoreCaseAndIdNot(code, id)) {
            throw ApiException.conflict("Project code is already in use");
        }
        validateDates(request.startDate(), request.endDate());
        validateRepositoryUrl(request.repositoryUrl());
        User manager = resolveManager(request.managerId(), actor);
        if (actor.getRole() != Role.ADMIN && !manager.getId().equals(project.getManager().getId())) {
            throw ApiException.forbidden();
        }

        project.setProjectCode(code);
        project.setName(request.name().trim());
        project.setDescription(trimToNull(request.description()));
        project.setManager(manager);
        if (request.status() != null) {
            project.setStatus(request.status());
        }
        if (request.priority() != null) {
            project.setPriority(request.priority());
        }
        project.setStartDate(request.startDate());
        project.setEndDate(request.endDate());
        project.setRepositoryUrl(trimToNull(request.repositoryUrl()));
        Project saved = projectRepository.save(project);
        record(actor, saved, "PROJECT_UPDATED", java.util.Map.of("name", oldName, "projectCode", oldCode),
                java.util.Map.of("name", saved.getName(), "projectCode", saved.getProjectCode()), null, null, null);
        return ProjectResponse.from(saved);
    }

    @Transactional
    public ProjectResponse updateStatus(UUID id, ProjectStatus status) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(id, actor);
        requireManagerOrAdmin(actor, project);
        ensureActiveProject(project);
        ProjectStatus previous = project.getStatus();
        project.setStatus(status);
        Project saved = projectRepository.save(project);
        record(actor, saved, "PROJECT_STATUS_CHANGED", java.util.Map.of("status", previous.name()),
                java.util.Map.of("status", status.name()), saved.getManager(), "Project status updated",
                saved.getName() + " status changed to " + status.name());
        return ProjectResponse.from(saved);
    }

    @Transactional
    public void archive(UUID id) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(id, actor);
        requireManagerOrAdmin(actor, project);
        if (project.getArchivedAt() == null) {
            project.setArchivedAt(Instant.now());
            projectRepository.save(project);
            record(actor, project, "PROJECT_ARCHIVED", null, java.util.Map.of("archived", true),
                    project.getManager(), "Project archived", project.getName() + " was archived");
        }
    }

    @Transactional
    public ProjectMemberResponse addMember(UUID projectId, UUID employeeId) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(projectId, actor);
        requireManagerOrAdmin(actor, project);
        ensureActiveProject(project);
        Employee employee = employeeRepository.findById(employeeId).orElseThrow(ApiException::notFound);
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw ApiException.conflict("Inactive employees cannot be assigned to projects");
        }
        if (projectMemberRepository.existsByProject_IdAndEmployee_Id(projectId, employeeId)) {
            throw ApiException.conflict("Employee is already a project member");
        }
        ProjectMember membership = new ProjectMember();
        membership.setProject(project);
        membership.setEmployee(employee);
        membership.setCreatedBy(actor);
        ProjectMember saved = projectMemberRepository.save(membership);
        record(actor, project, "PROJECT_MEMBER_ADDED", null, java.util.Map.of("employeeId", employeeId.toString()),
                employee.getUser(), "Added to project", "You were added to " + project.getName());
        return ProjectMemberResponse.from(saved);
    }

    @Transactional
    public void removeMember(UUID projectId, UUID employeeId) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(projectId, actor);
        requireManagerOrAdmin(actor, project);
        ensureActiveProject(project);
        ProjectMember membership = projectMemberRepository
                .findByProject_IdAndEmployee_Id(projectId, employeeId)
                .orElseThrow(ApiException::notFound);
        if (taskRepository.existsByProject_IdAndAssigneeId(projectId, employeeId)) {
            throw ApiException.conflict("Reassign or unassign project tasks before removing this employee");
        }
        projectMemberRepository.delete(membership);
        record(actor, project, "PROJECT_MEMBER_REMOVED", java.util.Map.of("employeeId", employeeId.toString()), null,
                membership.getEmployee().getUser(), "Removed from project", "You were removed from " + project.getName());
    }

    @Transactional(readOnly = true)
    public List<ProjectMemberResponse> members(UUID projectId) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(projectId, actor);
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.PROJECT_MANAGER
                && !isProjectMember(projectId, actor)) {
            throw ApiException.notFound();
        }
        return projectMemberRepository.findByProject_Id(projectId).stream()
                .map(ProjectMemberResponse::from).toList();
    }

    @Transactional
    public ProjectTeamResponse addTeam(UUID projectId, UUID teamId) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(projectId, actor);
        requireManagerOrAdmin(actor, project);
        ensureActiveProject(project);
        Team team = teamRepository.findById(teamId).orElseThrow(ApiException::notFound);
        if (!Boolean.TRUE.equals(team.getActive())) {
            throw ApiException.conflict("Inactive teams cannot be assigned to projects");
        }
        if (projectTeamRepository.existsByProject_IdAndTeam_IdAndRemovedAtIsNull(projectId, teamId)) {
            throw ApiException.conflict("Team is already assigned to this project");
        }
        ProjectTeam assignment = new ProjectTeam();
        assignment.setProject(project);
        assignment.setTeam(team);
        ProjectTeam saved = projectTeamRepository.save(assignment);
        record(actor, project, "PROJECT_TEAM_ADDED", null, java.util.Map.of("teamId", teamId.toString()),
                project.getManager(), "Team assigned", team.getName() + " was assigned to " + project.getName());
        return ProjectTeamResponse.from(saved);
    }

    @Transactional
    public void removeTeam(UUID projectId, UUID teamId) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(projectId, actor);
        requireManagerOrAdmin(actor, project);
        ensureActiveProject(project);
        ProjectTeam assignment = projectTeamRepository
                .findByProject_IdAndTeam_IdAndRemovedAtIsNull(projectId, teamId)
                .orElseThrow(ApiException::notFound);
        assignment.setRemovedAt(Instant.now());
        projectTeamRepository.save(assignment);
        record(actor, project, "PROJECT_TEAM_REMOVED", java.util.Map.of("teamId", teamId.toString()), null,
                project.getManager(), "Team removed", assignment.getTeam().getName() + " was removed from " + project.getName());
    }

    @Transactional(readOnly = true)
    public List<ProjectTeamResponse> teams(UUID projectId) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(projectId, actor);
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.PROJECT_MANAGER
                && !isProjectMember(projectId, actor)) {
            throw ApiException.notFound();
        }
        return projectTeamRepository.findByProject_IdAndRemovedAtIsNull(projectId).stream()
                .map(ProjectTeamResponse::from).toList();
    }

    private Project findAccessibleProject(UUID id, User actor) {
        Project project = projectRepository.findById(id).orElseThrow(ApiException::notFound);
        if (actor.getRole() == Role.ADMIN) {
            return project;
        }
        if (actor.getRole() == Role.PROJECT_MANAGER && actor.getId().equals(project.getManager().getId())) {
            return project;
        }
        if (actor.getRole() == Role.EMPLOYEE && isProjectMember(id, actor)) {
            return project;
        }
        throw ApiException.notFound();
    }

    private boolean isProjectMember(UUID projectId, User actor) {
        return employeeRepository.findByUserId(actor.getId())
                .filter(employee -> employee.getEmploymentStatus() == EmploymentStatus.ACTIVE)
                .map(employee -> projectMemberRepository.existsByProject_IdAndEmployee_Id(projectId, employee.getId()))
                .orElse(false);
    }

    private User resolveManager(UUID managerId, User actor) {
        if (actor.getRole() != Role.ADMIN && !actor.getId().equals(managerId)) {
            throw ApiException.forbidden();
        }
        User manager = userRepository.findById(managerId).orElseThrow(ApiException::notFound);
        if (!Boolean.TRUE.equals(manager.getActive()) || manager.getRole() != Role.PROJECT_MANAGER) {
            throw ApiException.badRequest("Project manager must be an active project manager account");
        }
        return manager;
    }

    private void requireProjectWriter(User actor) {
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.PROJECT_MANAGER) {
            throw ApiException.forbidden();
        }
    }

    private void requireManagerOrAdmin(User actor, Project project) {
        if (actor.getRole() != Role.ADMIN
                && !(actor.getRole() == Role.PROJECT_MANAGER && actor.getId().equals(project.getManager().getId()))) {
            throw ApiException.forbidden();
        }
    }

    private void ensureActiveProject(Project project) {
        if (project.getArchivedAt() != null) {
            throw ApiException.conflict("Archived projects cannot receive new assignments");
        }
    }

    private void validateDates(java.time.LocalDate startDate, java.time.LocalDate endDate) {
        if (startDate != null && endDate != null && endDate.isBefore(startDate)) {
            throw ApiException.badRequest("Project end date cannot be before its start date");
        }
    }

    private void validateRepositoryUrl(String value) {
        if (value == null || value.isBlank()) {
            return;
        }
        URI uri;
        try {
            uri = URI.create(value.trim());
        } catch (IllegalArgumentException exception) {
            throw ApiException.badRequest("Repository URL must be a valid HTTP or HTTPS URL");
        }
        String scheme = uri.getScheme();
        if (!uri.isAbsolute() || uri.getHost() == null || uri.getUserInfo() != null
                || !("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))) {
            throw ApiException.badRequest("Repository URL must be a valid HTTP or HTTPS URL");
        }
    }

    private String normalizeCode(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}

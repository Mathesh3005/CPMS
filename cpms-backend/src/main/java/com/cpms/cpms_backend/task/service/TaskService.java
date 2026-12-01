package com.cpms.cpms_backend.task.service;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.activity.service.ActivityEventService;
import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.project.entity.Project;
import com.cpms.cpms_backend.project.repository.ProjectMemberRepository;
import com.cpms.cpms_backend.project.repository.ProjectRepository;
import com.cpms.cpms_backend.task.dto.TaskCreateRequest;
import com.cpms.cpms_backend.task.dto.TaskResponse;
import com.cpms.cpms_backend.task.dto.TaskUpdateRequest;
import com.cpms.cpms_backend.task.entity.Task;
import com.cpms.cpms_backend.task.enums.TaskPriority;
import com.cpms.cpms_backend.task.enums.TaskStatus;
import com.cpms.cpms_backend.task.repository.TaskRepository;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final EmployeeRepository employeeRepository;
    private final CurrentUserService currentUserService;
    private final ActivityEventService activityEventService;

    @Autowired
    public TaskService(
            TaskRepository taskRepository,
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            EmployeeRepository employeeRepository,
            CurrentUserService currentUserService,
            ActivityEventService activityEventService
    ) {
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.employeeRepository = employeeRepository;
        this.currentUserService = currentUserService;
        this.activityEventService = activityEventService;
    }

    // Retained for isolated unit tests that do not exercise persistence side effects.
    public TaskService(TaskRepository taskRepository, ProjectRepository projectRepository,
                       ProjectMemberRepository projectMemberRepository, EmployeeRepository employeeRepository,
                       CurrentUserService currentUserService) {
        this(taskRepository, projectRepository, projectMemberRepository, employeeRepository,
                currentUserService, null);
    }

    private void record(User actor, Task task, String action, java.util.Map<String, Object> oldValues,
                        java.util.Map<String, Object> newValues, User recipient, String title, String message) {
        if (activityEventService != null) {
            activityEventService.recordTaskEvent(actor, task, action, oldValues, newValues, recipient, title, message);
        }
    }

    @Transactional
    public TaskResponse create(TaskCreateRequest request) {
        User actor = currentUserService.requireCurrentUser();
        Project project = findAccessibleProject(request.projectId(), actor);
        requireTaskManager(actor);
        ensureActiveProject(project);
        validateDates(request.startDate(), request.dueDate());
        validateTitle(request.title());

        Task task = new Task();
        task.setProject(project);
        task.setTitle(request.title().trim());
        task.setDescription(trimToNull(request.description()));
        task.setPriority(request.priority() == null ? TaskPriority.MEDIUM : request.priority());
        task.setStartDate(request.startDate());
        task.setDueDate(request.dueDate());
        task.setCreatedBy(actor);
        Task saved = taskRepository.save(task);
        record(actor, saved, "TASK_CREATED", null, java.util.Map.of("title", saved.getTitle()),
                null, null, null);
        return TaskResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public TaskResponse get(UUID id) {
        User actor = currentUserService.requireCurrentUser();
        Task task = findTask(id);
        requireProjectAccess(task.getProject(), actor);
        return TaskResponse.from(task);
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskResponse> search(
            UUID projectId,
            TaskStatus status,
            TaskPriority priority,
            UUID assigneeId,
            String query,
            int page,
            int size
    ) {
        User actor = currentUserService.requireCurrentUser();
        validatePage(page, size);
        if (projectId != null) {
            findAccessibleProject(projectId, actor);
        }

        Specification<Task> specification = buildSearchSpecification(
                actor, projectId, status, priority, assigneeId, query
        );
        var results = taskRepository.findAll(specification, PageRequest.of(
                page,
                size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))
        ));
        return PageResponse.from(results, TaskResponse::from);
    }

    @Transactional
    public TaskResponse update(UUID id, TaskUpdateRequest request) {
        User actor = currentUserService.requireCurrentUser();
        Task task = findManagedTask(id, actor);
        validateDates(request.startDate(), request.dueDate());
        validateTitle(request.title());
        if (request.description() != null && request.description().length() > 10000) {
            throw ApiException.badRequest("Task description cannot exceed 10000 characters");
        }

        String oldTitle = task.getTitle();
        task.setTitle(request.title().trim());
        task.setDescription(trimToNull(request.description()));
        task.setStartDate(request.startDate());
        task.setDueDate(request.dueDate());
        Task saved = taskRepository.save(task);
        record(actor, saved, "TASK_UPDATED", java.util.Map.of("title", oldTitle),
                java.util.Map.of("title", saved.getTitle()), null, null, null);
        return TaskResponse.from(saved);
    }

    @Transactional
    public TaskResponse updateStatus(UUID id, TaskStatus status) {
        User actor = currentUserService.requireCurrentUser();
        Task task = findManagedTask(id, actor);
        if (status == null) {
            throw ApiException.badRequest("Task status is required");
        }
        TaskStatus oldStatus = task.getStatus();
        task.setStatus(status);
        task.setCompletedAt(status == TaskStatus.COMPLETED ? Instant.now() : null);
        Task saved = taskRepository.save(task);
        record(actor, saved, "TASK_STATUS_CHANGED", java.util.Map.of("status", oldStatus.name()),
                java.util.Map.of("status", status.name()), null, null, null);
        return TaskResponse.from(saved);
    }

    @Transactional
    public TaskResponse updatePriority(UUID id, TaskPriority priority) {
        User actor = currentUserService.requireCurrentUser();
        Task task = findManagedTask(id, actor);
        if (priority == null) {
            throw ApiException.badRequest("Task priority is required");
        }
        TaskPriority oldPriority = task.getPriority();
        task.setPriority(priority);
        Task saved = taskRepository.save(task);
        record(actor, saved, "TASK_PRIORITY_CHANGED", java.util.Map.of("priority", oldPriority.name()),
                java.util.Map.of("priority", priority.name()), null, null, null);
        return TaskResponse.from(saved);
    }

    @Transactional
    public TaskResponse assign(UUID id, UUID employeeId) {
        User actor = currentUserService.requireCurrentUser();
        Task task = findManagedTask(id, actor);
        if (employeeId == null) {
            throw ApiException.badRequest("Assignee employee ID is required");
        }
        Employee employee = employeeRepository.findById(employeeId).orElseThrow(ApiException::notFound);
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw ApiException.conflict("Inactive employees cannot be assigned to tasks");
        }
        UUID projectId = task.getProject().getId();
        if (!projectMemberRepository.existsByProject_IdAndEmployee_Id(projectId, employeeId)) {
            throw ApiException.conflict("Task assignee must be an active member of the same project");
        }
        UUID previousAssigneeId = task.getAssigneeId();
        task.setAssigneeId(employeeId);
        Task saved = taskRepository.save(task);
        User recipient = employee.getUser();
        record(actor, saved, "TASK_ASSIGNED", previousAssigneeId == null ? null : java.util.Map.of("assigneeId", previousAssigneeId.toString()),
                java.util.Map.of("assigneeId", employeeId.toString()), recipient,
                "Task assigned", "You have been assigned to task: " + saved.getTitle());
        return TaskResponse.from(saved);
    }

    @Transactional
    public void unassign(UUID id) {
        User actor = currentUserService.requireCurrentUser();
        Task task = findManagedTask(id, actor);
        UUID previousAssigneeId = task.getAssigneeId();
        User recipient = null;
        if (previousAssigneeId != null) {
            recipient = employeeRepository.findById(previousAssigneeId).map(Employee::getUser).orElse(null);
        }
        task.setAssigneeId(null);
        Task saved = taskRepository.save(task);
        record(actor, saved, "TASK_UNASSIGNED", previousAssigneeId == null ? null : java.util.Map.of("assigneeId", previousAssigneeId.toString()),
                java.util.Map.of("assigneeId", "unassigned"), recipient,
                "Task unassigned", "You are no longer assigned to task: " + saved.getTitle());
    }

    private Specification<Task> buildSearchSpecification(
            User actor,
            UUID projectId,
            TaskStatus status,
            TaskPriority priority,
            UUID assigneeId,
            String query
    ) {
        List<UUID> memberProjectIds = actor.getRole() == Role.EMPLOYEE
                ? accessibleProjectIds(actor)
                : List.of();
        return (root, criteriaQuery, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (actor.getRole() == Role.PROJECT_MANAGER) {
                predicates.add(builder.equal(root.get("project").get("manager").get("id"), actor.getId()));
            } else if (actor.getRole() == Role.EMPLOYEE) {
                predicates.add(memberProjectIds.isEmpty()
                        ? builder.disjunction()
                        : root.get("project").get("id").in(memberProjectIds));
            } else if (actor.getRole() != Role.ADMIN) {
                predicates.add(builder.disjunction());
            }
            if (projectId != null) {
                predicates.add(builder.equal(root.get("project").get("id"), projectId));
            }
            if (status != null) {
                predicates.add(builder.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(builder.equal(root.get("priority"), priority));
            }
            if (assigneeId != null) {
                predicates.add(builder.equal(root.get("assigneeId"), assigneeId));
            }
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(builder.like(builder.lower(root.get("title")), pattern));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };
    }

    private Task findTask(UUID id) {
        return taskRepository.findById(id).orElseThrow(ApiException::notFound);
    }

    private Task findManagedTask(UUID id, User actor) {
        Task task = findTask(id);
        Project project = task.getProject();
        requireProjectAccess(project, actor);
        requireTaskManager(actor);
        ensureActiveProject(project);
        return task;
    }

    private Project findAccessibleProject(UUID id, User actor) {
        Project project = projectRepository.findById(id).orElseThrow(ApiException::notFound);
        requireProjectAccess(project, actor);
        return project;
    }

    private void requireProjectAccess(Project project, User actor) {
        if (actor.getRole() == Role.ADMIN) {
            return;
        }
        if (actor.getRole() == Role.PROJECT_MANAGER
                && actor.getId().equals(project.getManager().getId())) {
            return;
        }
        if (actor.getRole() == Role.EMPLOYEE && isActiveProjectMember(project.getId(), actor)) {
            return;
        }
        throw ApiException.notFound();
    }

    private void requireTaskManager(User actor) {
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.PROJECT_MANAGER) {
            throw ApiException.forbidden();
        }
    }

    private boolean isActiveProjectMember(UUID projectId, User actor) {
        return activeEmployee(actor)
                .map(employee -> projectMemberRepository.existsByProject_IdAndEmployee_Id(
                        projectId, employee.getId()
                ))
                .orElse(false);
    }

    private List<UUID> accessibleProjectIds(User actor) {
        return activeEmployee(actor)
                .map(employee -> projectMemberRepository.findProjectIdsByEmployeeId(employee.getId()))
                .orElse(List.of());
    }

    private java.util.Optional<Employee> activeEmployee(User actor) {
        return employeeRepository.findByUserId(actor.getId())
                .filter(employee -> employee.getEmploymentStatus() == EmploymentStatus.ACTIVE);
    }

    private void ensureActiveProject(Project project) {
        if (project.getArchivedAt() != null) {
            throw ApiException.conflict("Archived projects cannot accept task changes");
        }
    }

    private void validateDates(LocalDate startDate, LocalDate dueDate) {
        if (startDate != null && dueDate != null && dueDate.isBefore(startDate)) {
            throw ApiException.badRequest("Task due date cannot be before its start date");
        }
    }

    private void validateTitle(String title) {
        if (title == null || title.isBlank()) {
            throw ApiException.badRequest("Task title must not be blank");
        }
        if (title.length() > 200) {
            throw ApiException.badRequest("Task title cannot exceed 200 characters");
        }
    }

    private void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw ApiException.badRequest("Page must be non-negative and size must be between 1 and 100");
        }
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}

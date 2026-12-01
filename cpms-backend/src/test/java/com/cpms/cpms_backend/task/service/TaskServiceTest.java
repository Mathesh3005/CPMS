package com.cpms.cpms_backend.task.service;

import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.project.entity.Project;
import com.cpms.cpms_backend.project.repository.ProjectMemberRepository;
import com.cpms.cpms_backend.project.repository.ProjectRepository;
import com.cpms.cpms_backend.task.dto.TaskCreateRequest;
import com.cpms.cpms_backend.task.dto.TaskUpdateRequest;
import com.cpms.cpms_backend.task.entity.Task;
import com.cpms.cpms_backend.task.enums.TaskPriority;
import com.cpms.cpms_backend.task.enums.TaskStatus;
import com.cpms.cpms_backend.task.repository.TaskRepository;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TaskServiceTest {

    @Mock private TaskRepository taskRepository;
    @Mock private ProjectRepository projectRepository;
    @Mock private ProjectMemberRepository projectMemberRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private CurrentUserService currentUserService;

    private TaskService service;

    @BeforeEach
    void setUp() {
        service = new TaskService(taskRepository, projectRepository, projectMemberRepository,
                employeeRepository, currentUserService);
    }

    @Test
    void createsTaskWithSchemaDefaultsAndValidatedDetails() {
        UUID projectId = UUID.randomUUID();
        User admin = user(Role.ADMIN, UUID.randomUUID());
        Project project = project(projectId, null);
        when(currentUserService.requireCurrentUser()).thenReturn(admin);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(taskRepository.save(any(Task.class))).thenAnswer(call -> call.getArgument(0));

        var response = service.create(new TaskCreateRequest(projectId, "  Deliver report  ", "  Details  ",
                null, null, null));

        assertEquals(projectId, response.projectId());
        assertEquals("Deliver report", response.title());
        assertEquals("Details", response.description());
        assertEquals(TaskStatus.TODO, response.status());
        assertEquals(TaskPriority.MEDIUM, response.priority());
        verify(taskRepository).save(any(Task.class));
    }

    @Test
    void rejectsInvalidDateRangeWithoutPersisting() {
        UUID projectId = UUID.randomUUID();
        User admin = user(Role.ADMIN, UUID.randomUUID());
        Project project = project(projectId, null);
        when(currentUserService.requireCurrentUser()).thenReturn(admin);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));

        ApiException exception = assertThrows(ApiException.class, () -> service.create(
                new TaskCreateRequest(projectId, "Task", null, null,
                        LocalDate.of(2026, 5, 2), LocalDate.of(2026, 5, 1))
        ));

        assertEquals(400, exception.getStatus().value());
        verify(taskRepository, never()).save(any());
    }

    @Test
    void preventsProjectManagerFromAccessingAnotherOwnersTask() {
        UUID taskId = UUID.randomUUID();
        User manager = user(Role.PROJECT_MANAGER, UUID.randomUUID());
        User owner = user(Role.PROJECT_MANAGER, UUID.randomUUID());
        User creator = user(Role.ADMIN, UUID.randomUUID());
        Project project = project(UUID.randomUUID(), owner);
        Task task = task(project, creator);
        when(currentUserService.requireCurrentUser()).thenReturn(manager);
        when(taskRepository.findById(taskId)).thenReturn(Optional.of(task));

        ApiException exception = assertThrows(ApiException.class, () -> service.get(taskId));

        assertEquals(404, exception.getStatus().value());
    }

    @Test
    void allowsEmployeeToReadTasksOnlyInActiveMemberProjects() {
        UUID taskId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        User employeeUser = user(Role.EMPLOYEE, userId);
        Employee employee = mock(Employee.class);
        when(employee.getEmploymentStatus()).thenReturn(EmploymentStatus.ACTIVE);
        when(employee.getId()).thenReturn(UUID.randomUUID());
        Project project = project(projectId, null);
        Task task = task(project, user(Role.ADMIN, UUID.randomUUID()));
        when(currentUserService.requireCurrentUser()).thenReturn(employeeUser);
        when(taskRepository.findById(taskId)).thenReturn(Optional.of(task));
        when(employeeRepository.findByUserId(userId)).thenReturn(Optional.of(employee));
        when(projectMemberRepository.existsByProject_IdAndEmployee_Id(projectId, employee.getId())).thenReturn(true);

        var response = service.get(taskId);

        assertEquals(projectId, response.projectId());
    }

    @Test
    void deniesEmployeeTaskWritesEvenWhenTheyCanReadTheProject() {
        UUID taskId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        User employeeUser = user(Role.EMPLOYEE, userId);
        Employee employee = mock(Employee.class);
        when(employee.getEmploymentStatus()).thenReturn(EmploymentStatus.ACTIVE);
        when(employee.getId()).thenReturn(UUID.randomUUID());
        Project project = project(projectId, null);
        Task task = task(project, user(Role.ADMIN, UUID.randomUUID()));
        when(currentUserService.requireCurrentUser()).thenReturn(employeeUser);
        when(taskRepository.findById(taskId)).thenReturn(Optional.of(task));
        when(employeeRepository.findByUserId(userId)).thenReturn(Optional.of(employee));
        when(projectMemberRepository.existsByProject_IdAndEmployee_Id(projectId, employee.getId())).thenReturn(true);

        ApiException exception = assertThrows(ApiException.class, () -> service.update(
                taskId, new TaskUpdateRequest("Changed", null, null, null)
        ));

        assertEquals(403, exception.getStatus().value());
        verify(taskRepository, never()).save(any());
    }

    @Test
    void requiresActiveProjectMembershipBeforeAssigningTask() {
        UUID taskId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        User admin = user(Role.ADMIN, UUID.randomUUID());
        Employee employee = mock(Employee.class);
        when(employee.getEmploymentStatus()).thenReturn(EmploymentStatus.ACTIVE);
        Project project = project(projectId, null);
        Task task = task(project, user(Role.ADMIN, UUID.randomUUID()));
        when(currentUserService.requireCurrentUser()).thenReturn(admin);
        when(taskRepository.findById(taskId)).thenReturn(Optional.of(task));
        when(employeeRepository.findById(employeeId)).thenReturn(Optional.of(employee));
        when(projectMemberRepository.existsByProject_IdAndEmployee_Id(projectId, employeeId)).thenReturn(false);

        ApiException exception = assertThrows(ApiException.class, () -> service.assign(taskId, employeeId));

        assertEquals(409, exception.getStatus().value());
        verify(taskRepository, never()).save(any());
    }

    @Test
    void updatesCompletionTimestampAndClearsItWhenTaskIsReopened() {
        UUID taskId = UUID.randomUUID();
        User admin = user(Role.ADMIN, UUID.randomUUID());
        Task task = task(project(UUID.randomUUID(), null), admin);
        when(currentUserService.requireCurrentUser()).thenReturn(admin);
        when(taskRepository.findById(taskId)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(call -> call.getArgument(0));

        service.updateStatus(taskId, TaskStatus.COMPLETED);
        assertNotNull(task.getCompletedAt());
        service.updateStatus(taskId, TaskStatus.IN_PROGRESS);

        assertNull(task.getCompletedAt());
        assertEquals(TaskStatus.IN_PROGRESS, task.getStatus());
    }

    @Test
    void returnsPaginatedTaskResponse() {
        User admin = user(Role.ADMIN, UUID.randomUUID());
        Task task = task(project(UUID.randomUUID(), null), admin);
        when(currentUserService.requireCurrentUser()).thenReturn(admin);
        when(taskRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(task)));

        var response = service.search(null, TaskStatus.TODO, null, null, "report", 0, 10);

        assertEquals(1, response.totalElements());
        assertEquals(1, response.content().size());
        assertEquals(TaskStatus.TODO, response.content().getFirst().status());
    }

    private Project project(UUID id, User manager) {
        Project project = mock(Project.class);
        lenient().when(project.getId()).thenReturn(id);
        lenient().when(project.getManager()).thenReturn(manager);
        lenient().when(project.getArchivedAt()).thenReturn(null);
        return project;
    }

    private Task task(Project project, User creator) {
        Task task = new Task();
        task.setProject(project);
        task.setCreatedBy(creator);
        task.setTitle("Task title");
        return task;
    }

    private User user(Role role, UUID id) {
        User user = mock(User.class);
        lenient().when(user.getRole()).thenReturn(role);
        lenient().when(user.getId()).thenReturn(id);
        return user;
    }
}

package com.cpms.cpms_backend.project.service;

import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.project.dto.ProjectRequest;
import com.cpms.cpms_backend.project.entity.Project;
import com.cpms.cpms_backend.project.entity.ProjectMember;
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
class ProjectServiceTest {

    @Mock private ProjectRepository projectRepository;
    @Mock private ProjectMemberRepository projectMemberRepository;
    @Mock private ProjectTeamRepository projectTeamRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private UserRepository userRepository;
    @Mock private TeamRepository teamRepository;
    @Mock private TaskRepository taskRepository;
    @Mock private CurrentUserService currentUserService;

    private ProjectService service;

    @BeforeEach
    void setUp() {
        service = new ProjectService(projectRepository, projectMemberRepository, projectTeamRepository,
                employeeRepository, userRepository, teamRepository, taskRepository, currentUserService);
    }

    @Test
    void createsProjectOwnedByAuthenticatedManagerWithoutCreatingMembership() {
        UUID managerId = UUID.randomUUID();
        User manager = user(Role.PROJECT_MANAGER, managerId);
        doReturn(manager).when(currentUserService).requireCurrentUser();
        when(projectRepository.existsByProjectCodeIgnoreCase("CP-1")).thenReturn(false);
        when(userRepository.findById(managerId)).thenReturn(Optional.of(manager));
        when(projectRepository.save(any(Project.class))).thenAnswer(call -> call.getArgument(0));

        var response = service.create(request("cp-1", managerId));

        assertEquals("CP-1", response.projectCode());
        assertEquals(ProjectStatus.PLANNING, response.status());
        assertEquals(ProjectPriority.MEDIUM, response.priority());
        verify(projectMemberRepository, never()).save(any());
    }

    @Test
    void rejectsEndDateBeforeStartDate() {
        UUID managerId = UUID.randomUUID();
        doReturn(user(Role.PROJECT_MANAGER, managerId)).when(currentUserService).requireCurrentUser();
        ProjectRequest invalid = new ProjectRequest("CP-1", "Project", null, managerId,
                null, null, java.time.LocalDate.of(2026, 5, 2),
                java.time.LocalDate.of(2026, 5, 1), null);

        assertEquals(400, assertThrows(ApiException.class,
                () -> service.create(invalid)).getStatus().value());
        verify(projectRepository, never()).save(any());
    }

    @Test
    void explicitlyAssignsActiveEmployeeToProject() {
        UUID projectId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        UUID managerId = UUID.randomUUID();
        User manager = user(Role.PROJECT_MANAGER, managerId);
        Project project = project(manager);
        Employee employee = new Employee();
        employee.setEmployeeCode("EMP-1");
        employee.setFullName("Employee One");
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        doReturn(manager).when(currentUserService).requireCurrentUser();
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(employeeRepository.findById(employeeId)).thenReturn(Optional.of(employee));
        when(projectMemberRepository.existsByProject_IdAndEmployee_Id(projectId, employeeId)).thenReturn(false);
        when(projectMemberRepository.save(any(ProjectMember.class))).thenAnswer(call -> call.getArgument(0));

        var response = service.addMember(projectId, employeeId);

        assertEquals("EMP-1", response.employeeCode());
        verify(projectMemberRepository).save(argThat(member -> member.getCreatedBy() == manager));
    }

    @Test
    void preventsRemovingMemberAssignedToTask() {
        UUID projectId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        User manager = user(Role.PROJECT_MANAGER, UUID.randomUUID());
        Project project = project(manager);
        ProjectMember member = new ProjectMember();
        doReturn(manager).when(currentUserService).requireCurrentUser();
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMemberRepository.findByProject_IdAndEmployee_Id(projectId, employeeId))
                .thenReturn(Optional.of(member));
        when(taskRepository.existsByProject_IdAndAssigneeId(projectId, employeeId)).thenReturn(true);

        assertEquals(409, assertThrows(ApiException.class,
                () -> service.removeMember(projectId, employeeId)).getStatus().value());
        verify(projectMemberRepository, never()).delete(any());
    }

    @Test
    void rejectsProjectManagerChangingAnotherOwnersProject() {
        UUID managerId = UUID.randomUUID();
        User manager = user(Role.PROJECT_MANAGER, managerId);
        Project project = project(user(Role.PROJECT_MANAGER, UUID.randomUUID()));
        doReturn(manager).when(currentUserService).requireCurrentUser();
        when(projectRepository.findById(any())).thenReturn(Optional.of(project));

        assertEquals(404, assertThrows(ApiException.class,
                () -> service.get(UUID.randomUUID())).getStatus().value());
    }

    @Test
    void rejectsDuplicateProjectCodes() {
        UUID managerId = UUID.randomUUID();
        doReturn(user(Role.PROJECT_MANAGER, managerId)).when(currentUserService).requireCurrentUser();
        when(projectRepository.existsByProjectCodeIgnoreCase("CP-1")).thenReturn(true);

        assertEquals(409, assertThrows(ApiException.class,
                () -> service.create(request("cp-1", managerId))).getStatus().value());
    }

    private ProjectRequest request(String code, UUID managerId) {
        return new ProjectRequest(code, "Project One", null, managerId,
                null, null, null, null, "https://example.org/repository");
    }

    private Project project(User manager) {
        Project project = new Project();
        project.setManager(manager);
        project.setStatus(ProjectStatus.ACTIVE);
        project.setPriority(ProjectPriority.MEDIUM);
        return project;
    }

    private User user(Role role, UUID id) {
        User user = mock(User.class);
        lenient().when(user.getRole()).thenReturn(role);
        lenient().when(user.getId()).thenReturn(id);
        lenient().when(user.getActive()).thenReturn(true);
        return user;
    }
}

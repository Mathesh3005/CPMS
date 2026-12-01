package com.cpms.cpms_backend.team.service;

import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.project.repository.ProjectTeamRepository;
import com.cpms.cpms_backend.team.repository.TeamRepository;
import com.cpms.cpms_backend.team.dto.TeamRequest;
import com.cpms.cpms_backend.team.entity.Team;
import com.cpms.cpms_backend.team.entity.TeamMember;
import com.cpms.cpms_backend.team.repository.TeamMemberRepository;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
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
class TeamServiceTest {

    @Mock private TeamRepository teamRepository;
    @Mock private TeamMemberRepository teamMemberRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private ProjectTeamRepository projectTeamRepository;
    @Mock private CurrentUserService currentUserService;

    private TeamService service;

    @BeforeEach
    void setUp() {
        service = new TeamService(teamRepository, teamMemberRepository, employeeRepository,
                projectTeamRepository, currentUserService);
    }

    @Test
    void createsTeamForAdministrator() {
        doReturn(user(Role.ADMIN)).when(currentUserService).requireCurrentUser();
        when(teamRepository.existsByNameIgnoreCase("Core Team")).thenReturn(false);
        when(teamRepository.save(any(Team.class))).thenAnswer(call -> call.getArgument(0));

        var response = service.create(new TeamRequest(" Core Team ", "Description"));

        assertEquals("Core Team", response.name());
        assertTrue(response.active());
    }

    @Test
    void addsActiveEmployeeAndPersistsMembership() {
        UUID teamId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        Team team = new Team();
        team.setActive(true);
        Employee employee = new Employee();
        employee.setEmployeeCode("EMP-1");
        employee.setFullName("Test Employee");
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        doReturn(user(Role.ADMIN)).when(currentUserService).requireCurrentUser();
        when(teamRepository.findById(teamId)).thenReturn(Optional.of(team));
        when(employeeRepository.findById(employeeId)).thenReturn(Optional.of(employee));
        when(teamMemberRepository.existsByTeamIdAndEmployeeIdAndRemovedAtIsNull(teamId, employeeId))
                .thenReturn(false);
        when(teamMemberRepository.save(any(TeamMember.class))).thenAnswer(call -> call.getArgument(0));

        var response = service.addMember(teamId, employeeId);

        assertEquals("EMP-1", response.employeeCode());
        verify(teamMemberRepository).save(argThat(member -> member.getRemovedAt() == null));
    }

    @Test
    void projectManagerCannotMutateGlobalTeamMembership() {
        UUID teamId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        doReturn(user(Role.PROJECT_MANAGER)).when(currentUserService).requireCurrentUser();

        assertEquals(403, assertThrows(ApiException.class,
                () -> service.addMember(teamId, employeeId)).getStatus().value());
        verify(teamRepository, never()).findById(any());
        verify(teamMemberRepository, never()).save(any());
    }

    @Test
    void rejectsDuplicateCurrentMembership() {
        UUID teamId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        Team team = new Team();
        team.setActive(true);
        Employee employee = new Employee();
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        doReturn(user(Role.ADMIN)).when(currentUserService).requireCurrentUser();
        when(teamRepository.findById(teamId)).thenReturn(Optional.of(team));
        when(employeeRepository.findById(employeeId)).thenReturn(Optional.of(employee));
        when(teamMemberRepository.existsByTeamIdAndEmployeeIdAndRemovedAtIsNull(teamId, employeeId))
                .thenReturn(true);

        assertEquals(409, assertThrows(ApiException.class,
                () -> service.addMember(teamId, employeeId)).getStatus().value());
        verify(teamMemberRepository, never()).save(any());
    }

    @Test
    void rejectsInactiveEmployees() {
        UUID teamId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        Team team = new Team();
        team.setActive(true);
        Employee employee = new Employee();
        employee.setEmploymentStatus(EmploymentStatus.INACTIVE);
        doReturn(user(Role.ADMIN)).when(currentUserService).requireCurrentUser();
        when(teamRepository.findById(teamId)).thenReturn(Optional.of(team));
        when(employeeRepository.findById(employeeId)).thenReturn(Optional.of(employee));

        assertEquals(409, assertThrows(ApiException.class,
                () -> service.addMember(teamId, employeeId)).getStatus().value());
        verify(teamMemberRepository, never()).save(any());
    }

    private User user(Role role) {
        User user = mock(User.class);
        lenient().when(user.getRole()).thenReturn(role);
        lenient().when(user.getId()).thenReturn(UUID.randomUUID());
        return user;
    }
}

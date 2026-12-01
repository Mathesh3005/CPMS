package com.cpms.cpms_backend.employee.service;

import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.dto.EmployeeRequest;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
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
class EmployeeServiceTest {

    @Mock private EmployeeRepository employeeRepository;
    @Mock private CurrentUserService currentUserService;
    @Mock private UserRepository userRepository;

    private EmployeeService service;

    @BeforeEach
    void setUp() {
        service = new EmployeeService(employeeRepository, currentUserService, userRepository);
    }

    @Test
    void createsProfileWithoutCreatingOrLinkingAnAccount() {
        doReturn(user(Role.ADMIN, UUID.randomUUID())).when(currentUserService).requireCurrentUser();
        when(employeeRepository.existsByEmployeeCodeIgnoreCase("EMP-1")).thenReturn(false);
        when(employeeRepository.save(any(Employee.class))).thenAnswer(call -> call.getArgument(0));

        var response = service.create(request(" emp-1 ", null));

        assertEquals("EMP-1", response.employeeCode());
        assertEquals(EmploymentStatus.ACTIVE, response.employmentStatus());
        verify(userRepository, never()).save(any());
        verify(employeeRepository).save(argThat(employee -> employee.getUser() == null));
    }

    @Test
    void rejectsDuplicateEmployeeCode() {
        doReturn(user(Role.ADMIN, UUID.randomUUID())).when(currentUserService).requireCurrentUser();
        when(employeeRepository.existsByEmployeeCodeIgnoreCase("EMP-1")).thenReturn(true);

        ApiException exception = assertThrows(ApiException.class,
                () -> service.create(request("emp-1", null)));

        assertEquals(409, exception.getStatus().value());
        verify(employeeRepository, never()).save(any());
    }

    @Test
    void linksOnlyAnExistingEmployeeAccountWhenExplicitlyRequested() {
        UUID userId = UUID.randomUUID();
        User linkedUser = user(Role.EMPLOYEE, userId);
        doReturn(user(Role.ADMIN, UUID.randomUUID())).when(currentUserService).requireCurrentUser();
        when(employeeRepository.existsByEmployeeCodeIgnoreCase("EMP-1")).thenReturn(false);
        when(userRepository.findById(userId)).thenReturn(Optional.of(linkedUser));
        when(employeeRepository.findByUserId(userId)).thenReturn(Optional.empty());
        when(employeeRepository.save(any(Employee.class))).thenAnswer(call -> call.getArgument(0));

        service.create(request("emp-1", userId));

        verify(employeeRepository).save(argThat(employee -> employee.getUser() == linkedUser));
        verify(userRepository, never()).save(any());
    }

    @Test
    void rejectsLinkingAnInactiveEmployeeAccount() {
        UUID userId = UUID.randomUUID();
        User inactiveUser = user(Role.EMPLOYEE, userId);
        when(inactiveUser.getActive()).thenReturn(false);
        doReturn(user(Role.ADMIN, UUID.randomUUID())).when(currentUserService).requireCurrentUser();
        when(employeeRepository.existsByEmployeeCodeIgnoreCase("EMP-1")).thenReturn(false);
        when(userRepository.findById(userId)).thenReturn(Optional.of(inactiveUser));

        ApiException exception = assertThrows(ApiException.class,
                () -> service.create(request("emp-1", userId)));

        assertEquals(409, exception.getStatus().value());
        verify(employeeRepository, never()).save(any());
    }

    @Test
    void employeeCannotReadAnotherEmployeesProfile() {
        UUID callerId = UUID.randomUUID();
        User caller = user(Role.EMPLOYEE, callerId);
        User other = user(Role.EMPLOYEE, UUID.randomUUID());
        Employee employee = new Employee();
        employee.setUser(other);
        doReturn(caller).when(currentUserService).requireCurrentUser();
        when(employeeRepository.findById(any())).thenReturn(Optional.of(employee));

        ApiException exception = assertThrows(ApiException.class, () -> service.get(UUID.randomUUID()));

        assertEquals(404, exception.getStatus().value());
    }

    private EmployeeRequest request(String code, UUID userId) {
        return new EmployeeRequest(code, "Test Employee", "Engineering", "Developer", null, null, userId);
    }

    private User user(Role role, UUID id) {
        User user = mock(User.class);
        lenient().when(user.getRole()).thenReturn(role);
        lenient().when(user.getId()).thenReturn(id);
        lenient().when(user.getActive()).thenReturn(true);
        return user;
    }
}

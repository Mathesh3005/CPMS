package com.cpms.cpms_backend.employee.service;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.dto.EmployeeRequest;
import com.cpms.cpms_backend.employee.dto.EmployeeResponse;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
import com.cpms.cpms_backend.user.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;

import jakarta.persistence.criteria.Predicate;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final CurrentUserService currentUserService;
    private final UserRepository userRepository;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            CurrentUserService currentUserService,
            UserRepository userRepository
    ) {
        this.employeeRepository = employeeRepository;
        this.currentUserService = currentUserService;
        this.userRepository = userRepository;
    }

    @Transactional
    public EmployeeResponse create(EmployeeRequest request) {
        requireAdmin();
        String code = normalizeCode(request.employeeCode());
        if (employeeRepository.existsByEmployeeCodeIgnoreCase(code)) {
            throw ApiException.conflict("Employee code is already in use");
        }

        Employee employee = new Employee();
        apply(employee, request, code);
        if (request.userId() != null) {
            employee.setUser(resolveUser(request.userId(), null));
        }
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        return EmployeeResponse.from(employeeRepository.save(employee));
    }

    @Transactional(readOnly = true)
    public EmployeeResponse get(UUID id) {
        User actor = currentUserService.requireCurrentUser();
        Employee employee = findEmployee(id);
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.PROJECT_MANAGER
                && (employee.getUser() == null || !actor.getId().equals(employee.getUser().getId()))) {
            throw ApiException.notFound();
        }
        return EmployeeResponse.from(employee);
    }

    @Transactional(readOnly = true)
    public PageResponse<EmployeeResponse> search(
            String query,
            String department,
            String designation,
            EmploymentStatus status,
            int page,
            int size
    ) {
        User actor = currentUserService.requireCurrentUser();
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.PROJECT_MANAGER) {
            throw ApiException.forbidden();
        }

        Specification<Employee> specification = (root, criteriaQuery, builder) -> {
            var predicates = new ArrayList<Predicate>();
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("fullName")), pattern),
                        builder.like(builder.lower(root.get("employeeCode")), pattern),
                        builder.like(builder.lower(root.get("department")), pattern),
                        builder.like(builder.lower(root.get("designation")), pattern)
                ));
            }
            if (department != null && !department.isBlank()) {
                predicates.add(builder.equal(builder.lower(root.get("department")), department.trim().toLowerCase(Locale.ROOT)));
            }
            if (designation != null && !designation.isBlank()) {
                predicates.add(builder.equal(builder.lower(root.get("designation")), designation.trim().toLowerCase(Locale.ROOT)));
            }
            if (status != null) {
                predicates.add(builder.equal(root.get("employmentStatus"), status));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };

        Page<Employee> results = employeeRepository.findAll(
                specification,
                PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "fullName"))
        );
        return PageResponse.from(results, EmployeeResponse::from);
    }

    @Transactional
    public EmployeeResponse update(UUID id, EmployeeRequest request) {
        requireAdmin();
        Employee employee = findEmployee(id);
        String code = normalizeCode(request.employeeCode());
        if (employeeRepository.existsByEmployeeCodeIgnoreCaseAndIdNot(code, id)) {
            throw ApiException.conflict("Employee code is already in use");
        }
        if (request.userId() != null) {
            User linkedUser = resolveUser(request.userId(), employee.getId());
            if (employee.getUser() != null && !employee.getUser().getId().equals(linkedUser.getId())) {
                throw ApiException.conflict("An employee account association cannot be replaced");
            }
            employee.setUser(linkedUser);
        }
        apply(employee, request, code);
        return EmployeeResponse.from(employeeRepository.save(employee));
    }

    @Transactional
    public void deactivate(UUID id) {
        requireAdmin();
        Employee employee = findEmployee(id);
        employee.setEmploymentStatus(EmploymentStatus.INACTIVE);
        employeeRepository.save(employee);
    }

    private Employee findEmployee(UUID id) {
        return employeeRepository.findById(id).orElseThrow(ApiException::notFound);
    }

    private void requireAdmin() {
        if (currentUserService.requireCurrentUser().getRole() != Role.ADMIN) {
            throw ApiException.forbidden();
        }
    }

    private void apply(Employee employee, EmployeeRequest request, String code) {
        employee.setEmployeeCode(code);
        employee.setFullName(request.fullName().trim());
        employee.setDepartment(trimToNull(request.department()));
        employee.setDesignation(trimToNull(request.designation()));
        employee.setPhone(trimToNull(request.phone()));
        employee.setJoiningDate(request.joiningDate());
    }

    private User resolveUser(UUID userId, UUID employeeId) {
        User user = userRepository.findById(userId).orElseThrow(ApiException::notFound);
        if (user.getRole() != Role.EMPLOYEE) {
            throw ApiException.badRequest("Only employee accounts can be linked to employee profiles");
        }
        var existingEmployee = employeeRepository.findByUserId(userId);
        if (existingEmployee.isPresent() && !existingEmployee.get().getId().equals(employeeId)) {
            throw ApiException.conflict("User account is already linked to an employee profile");
        }
        return user;
    }

    private String normalizeCode(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}

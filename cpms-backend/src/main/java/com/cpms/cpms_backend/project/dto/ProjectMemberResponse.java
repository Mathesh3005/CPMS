package com.cpms.cpms_backend.project.dto;

import com.cpms.cpms_backend.project.entity.ProjectMember;

import java.time.Instant;
import java.util.UUID;

public record ProjectMemberResponse(
        UUID employeeId,
        String employeeCode,
        String fullName,
        String department,
        String designation,
        Instant assignedAt
) {
    public static ProjectMemberResponse from(ProjectMember membership) {
        var employee = membership.getEmployee();
        return new ProjectMemberResponse(
                employee.getId(), employee.getEmployeeCode(), employee.getFullName(),
                employee.getDepartment(), employee.getDesignation(), membership.getAssignedAt()
        );
    }
}

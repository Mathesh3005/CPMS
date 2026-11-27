package com.cpms.cpms_backend.team.dto;

import com.cpms.cpms_backend.team.entity.TeamMember;

import java.time.Instant;
import java.util.UUID;

public record TeamMemberResponse(
        UUID employeeId,
        String employeeCode,
        String fullName,
        String department,
        String designation,
        Instant joinedAt
) {
    public static TeamMemberResponse from(TeamMember membership) {
        var employee = membership.getEmployee();
        return new TeamMemberResponse(
                employee.getId(), employee.getEmployeeCode(), employee.getFullName(),
                employee.getDepartment(), employee.getDesignation(), membership.getJoinedAt()
        );
    }
}

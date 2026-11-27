package com.cpms.cpms_backend.team.repository;

import com.cpms.cpms_backend.team.entity.TeamMember;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TeamMemberRepository
        extends JpaRepository<TeamMember, UUID> {

    @EntityGraph(attributePaths = "employee")
    List<TeamMember> findByTeamIdAndRemovedAtIsNull(UUID teamId);

    List<TeamMember> findByEmployeeIdAndRemovedAtIsNull(UUID employeeId);

    Optional<TeamMember> findByTeamIdAndEmployeeIdAndRemovedAtIsNull(
            UUID teamId,
            UUID employeeId
    );

    boolean existsByTeamIdAndEmployeeIdAndRemovedAtIsNull(
            UUID teamId,
            UUID employeeId
    );
}
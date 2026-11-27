package com.cpms.cpms_backend.project.repository;

import com.cpms.cpms_backend.project.entity.ProjectMember;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectMemberRepository
        extends JpaRepository<ProjectMember, UUID> {

    @EntityGraph(attributePaths = "employee")
    List<ProjectMember> findByProject_Id(UUID projectId);

    List<ProjectMember> findByEmployee_Id(UUID employeeId);

    Optional<ProjectMember> findByProject_IdAndEmployee_Id(
            UUID projectId,
            UUID employeeId
    );

    boolean existsByProject_IdAndEmployee_Id(
            UUID projectId,
            UUID employeeId
    );
}
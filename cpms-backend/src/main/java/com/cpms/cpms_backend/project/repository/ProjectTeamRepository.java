package com.cpms.cpms_backend.project.repository;

import com.cpms.cpms_backend.project.entity.ProjectTeam;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectTeamRepository
        extends JpaRepository<ProjectTeam, UUID> {

    @EntityGraph(attributePaths = "team")
    List<ProjectTeam> findByProject_IdAndRemovedAtIsNull(UUID projectId);

    List<ProjectTeam> findByTeam_IdAndRemovedAtIsNull(UUID teamId);

    Optional<ProjectTeam> findByProject_IdAndTeam_IdAndRemovedAtIsNull(
            UUID projectId,
            UUID teamId
    );

    boolean existsByProject_IdAndTeam_IdAndRemovedAtIsNull(
            UUID projectId,
            UUID teamId
    );

    long countByTeam_IdAndRemovedAtIsNullAndProject_Manager_IdAndProject_ArchivedAtIsNull(
            UUID teamId,
            UUID managerId
    );
}
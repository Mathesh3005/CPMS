package com.cpms.cpms_backend.project.repository;

import com.cpms.cpms_backend.project.entity.ProjectTeam;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectTeamRepository
        extends JpaRepository<ProjectTeam, UUID> {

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
}
package com.cpms.cpms_backend.project.repository;

import com.cpms.cpms_backend.project.entity.Project;
import com.cpms.cpms_backend.project.enums.ProjectStatus;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectRepository extends JpaRepository<Project, UUID> {

    Optional<Project> findByProjectCode(String projectCode);

    boolean existsByProjectCode(String projectCode);

    List<Project> findByManager_IdAndArchivedAtIsNull(UUID managerId);

    List<Project> findByStatusAndArchivedAtIsNull(ProjectStatus status);

    List<Project> findByArchivedAtIsNull();
}
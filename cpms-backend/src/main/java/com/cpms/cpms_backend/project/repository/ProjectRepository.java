package com.cpms.cpms_backend.project.repository;

import com.cpms.cpms_backend.project.entity.Project;
import com.cpms.cpms_backend.project.enums.ProjectStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectRepository extends JpaRepository<Project, UUID>, JpaSpecificationExecutor<Project> {

    Optional<Project> findByProjectCode(String projectCode);

    boolean existsByProjectCode(String projectCode);

    boolean existsByProjectCodeIgnoreCase(String projectCode);

    boolean existsByProjectCodeIgnoreCaseAndIdNot(String projectCode, UUID id);

    List<Project> findByManager_IdAndArchivedAtIsNull(UUID managerId);

    List<Project> findByStatusAndArchivedAtIsNull(ProjectStatus status);

    List<Project> findByArchivedAtIsNull();
}
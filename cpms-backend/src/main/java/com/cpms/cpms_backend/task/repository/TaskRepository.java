package com.cpms.cpms_backend.task.repository;

import com.cpms.cpms_backend.task.entity.Task;
import com.cpms.cpms_backend.task.enums.TaskStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<Task, UUID>, JpaSpecificationExecutor<Task> {

    List<Task> findByProject_Id(UUID projectId);

    List<Task> findByAssigneeId(UUID assigneeId);

    List<Task> findByProject_IdAndStatus(
            UUID projectId,
            TaskStatus status
    );

    List<Task> findByDueDateBeforeAndStatusNot(
            LocalDate date,
            TaskStatus status
    );

    long countByProject_Id(UUID projectId);

    long countByProject_IdAndStatus(
            UUID projectId,
            TaskStatus status
    );

    boolean existsByProject_IdAndAssigneeId(UUID projectId, UUID assigneeId);
}
package com.cpms.cpms_backend.team.repository;

import com.cpms.cpms_backend.team.entity.Team;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TeamRepository extends JpaRepository<Team, UUID> {

    Optional<Team> findByName(String name);

    boolean existsByName(String name);

    List<Team> findByActive(Boolean active);
}
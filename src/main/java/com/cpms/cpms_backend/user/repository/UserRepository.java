package com.cpms.cpms_backend.user.repository;

import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    List<User> findByRoleAndActive(Role role, Boolean active);
}
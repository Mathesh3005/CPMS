package com.cpms.cpms_backend.config;

import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;
import com.cpms.cpms_backend.user.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Locale;

@Configuration
public class AdminBootstrapConfig {

    @Bean
    @ConditionalOnProperty(
            name = "app.bootstrap.admin.enabled",
            havingValue = "true"
    )
    CommandLineRunner createInitialAdmin(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.bootstrap.admin.email}") String email,
            @Value("${app.bootstrap.admin.password}") String password
    ) {
        return args -> {
            String normalizedEmail =
                    email.trim().toLowerCase(Locale.ROOT);

            if (password == null || password.length() < 12) {
                throw new IllegalStateException(
                        "Bootstrap admin password must contain at least 12 characters"
                );
            }

            if (userRepository.existsByEmail(normalizedEmail)) {
                System.out.println(
                        "Admin bootstrap skipped: account already exists."
                );
                return;
            }

            User admin = User.create(
                    normalizedEmail,
                    passwordEncoder.encode(password),
                    Role.ADMIN
            );

            userRepository.save(admin);

            System.out.println(
                    "Initial ADMIN account created successfully."
            );
        };
    }
}
package com.cpms.cpms_backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI cpmsOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("CPMS API")
                        .description("REST API for the Company Project Management System. The API is stateless: POST /api/v1/auth/login and CORS preflight requests are public; all other endpoints require Authorization: Bearer <JWT>. Access is granted according to roles loaded from the database.")
                        .version("v1"))
                .components(new Components()
                        .addSecuritySchemes("bearerAuth", new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")));
    }
}

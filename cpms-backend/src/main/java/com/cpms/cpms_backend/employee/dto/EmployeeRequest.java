package com.cpms.cpms_backend.employee.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record EmployeeRequest(
        @NotBlank @Size(max = 40) String employeeCode,
        @NotBlank @Size(max = 160) String fullName,
        @Size(max = 120) String department,
        @Size(max = 120) String designation,
        @Size(max = 30) String phone,
        @PastOrPresent LocalDate joiningDate,
        UUID userId
) {
}

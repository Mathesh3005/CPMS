package com.cpms.cpms_backend.team.controller;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.exception.ApiErrorResponse;
import com.cpms.cpms_backend.team.dto.TeamMemberResponse;
import com.cpms.cpms_backend.team.dto.TeamRequest;
import com.cpms.cpms_backend.team.dto.TeamResponse;
import com.cpms.cpms_backend.team.service.TeamService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/teams")
@Validated
@Tag(name = "Teams")
@SecurityRequirement(name = "bearerAuth")
public class TeamController {

    private final TeamService teamService;

    public TeamController(TeamService teamService) {
        this.teamService = teamService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TeamResponse create(@Valid @RequestBody TeamRequest request) {
        return teamService.create(request);
    }

    @GetMapping("/{id}")
    public TeamResponse get(@PathVariable UUID id) {
        return teamService.get(id);
    }

    @GetMapping
    public PageResponse<TeamResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
    ) {
        return teamService.search(q, active, page, size);
    }

    @GetMapping("/search")
    public PageResponse<TeamResponse> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
    ) {
        return teamService.search(q, active, page, size);
    }

    @PutMapping("/{id}")
    public TeamResponse update(@PathVariable UUID id, @Valid @RequestBody TeamRequest request) {
        return teamService.update(id, request);
    }

    @PatchMapping("/{id}/deactivate")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable UUID id) {
        teamService.deactivate(id);
    }

    @PostMapping("/{teamId}/members/{employeeId}")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add an employee to a team without changing project membership")
    public TeamMemberResponse addMember(@PathVariable UUID teamId, @PathVariable UUID employeeId) {
        return teamService.addMember(teamId, employeeId);
    }

    @DeleteMapping("/{teamId}/members/{employeeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable UUID teamId, @PathVariable UUID employeeId) {
        teamService.removeMember(teamId, employeeId);
    }

    @GetMapping("/{teamId}/members")
    public List<TeamMemberResponse> members(@PathVariable UUID teamId) {
        return teamService.members(teamId);
    }
}

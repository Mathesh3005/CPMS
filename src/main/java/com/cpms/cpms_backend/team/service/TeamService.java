package com.cpms.cpms_backend.team.service;

import com.cpms.cpms_backend.api.dto.PageResponse;
import com.cpms.cpms_backend.auth.security.CurrentUserService;
import com.cpms.cpms_backend.employee.entity.Employee;
import com.cpms.cpms_backend.employee.enums.EmploymentStatus;
import com.cpms.cpms_backend.employee.repository.EmployeeRepository;
import com.cpms.cpms_backend.exception.ApiException;
import com.cpms.cpms_backend.project.repository.ProjectTeamRepository;
import com.cpms.cpms_backend.team.dto.TeamMemberResponse;
import com.cpms.cpms_backend.team.dto.TeamRequest;
import com.cpms.cpms_backend.team.dto.TeamResponse;
import com.cpms.cpms_backend.team.entity.Team;
import com.cpms.cpms_backend.team.entity.TeamMember;
import com.cpms.cpms_backend.team.repository.TeamMemberRepository;
import com.cpms.cpms_backend.team.repository.TeamRepository;
import com.cpms.cpms_backend.user.entity.User;
import com.cpms.cpms_backend.user.enums.Role;

import jakarta.persistence.criteria.Predicate;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class TeamService {

    private final TeamRepository teamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final EmployeeRepository employeeRepository;
    private final ProjectTeamRepository projectTeamRepository;
    private final CurrentUserService currentUserService;

    public TeamService(
            TeamRepository teamRepository,
            TeamMemberRepository teamMemberRepository,
            EmployeeRepository employeeRepository,
            ProjectTeamRepository projectTeamRepository,
            CurrentUserService currentUserService
    ) {
        this.teamRepository = teamRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.employeeRepository = employeeRepository;
        this.projectTeamRepository = projectTeamRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public TeamResponse create(TeamRequest request) {

        requireAdmin();

        String name = request.name().trim();

        if (teamRepository.existsByName(name)) {
            throw ApiException.conflict("Team name is already in use");
        }

        Team team = new Team();
        team.setName(name);
        team.setDescription(trimToNull(request.description()));
        team.setActive(true);

        return TeamResponse.from(teamRepository.save(team));
    }

    @Transactional(readOnly = true)
    public TeamResponse get(UUID id) {

        User actor = currentUserService.requireCurrentUser();

        Team team = findTeam(id);

        if (actor.getRole() != Role.ADMIN
                && !Boolean.TRUE.equals(team.getActive())) {
            throw ApiException.notFound();
        }

        return TeamResponse.from(team);
    }

    @Transactional(readOnly = true)
    public PageResponse<TeamResponse> search(
            String query,
            Boolean active,
            int page,
            int size
    ) {

        User actor = currentUserService.requireCurrentUser();

        validatePage(page, size);

        Specification<Team> specification = (root, criteriaQuery, builder) -> {

            var predicates = new ArrayList<Predicate>();

            if (query != null && !query.isBlank()) {

                String pattern = "%"
                        + query.trim().toLowerCase(Locale.ROOT)
                        + "%";

                predicates.add(builder.or(
                        builder.like(
                                builder.lower(root.get("name")),
                                pattern
                        ),
                        builder.like(
                                builder.lower(root.get("description")),
                                pattern
                        )
                ));
            }

            if (active != null) {
                predicates.add(
                        builder.equal(root.get("active"), active)
                );
            }

            if (actor.getRole() != Role.ADMIN) {
                predicates.add(
                        builder.isTrue(root.get("active"))
                );
            }

            return builder.and(
                    predicates.toArray(Predicate[]::new)
            );
        };

        var results = teamRepository.findAll(
                specification,
                PageRequest.of(
                        page,
                        size,
                        Sort.by(Sort.Direction.ASC, "name")
                )
        );

        return PageResponse.from(results, TeamResponse::from);
    }

    @Transactional
    public TeamResponse update(UUID id, TeamRequest request) {

        requireAdmin();

        Team team = findTeam(id);

        String name = request.name().trim();

        if (!team.getName().equalsIgnoreCase(name)
                && teamRepository.existsByName(name)) {
            throw ApiException.conflict("Team name is already in use");
        }

        team.setName(name);
        team.setDescription(trimToNull(request.description()));

        return TeamResponse.from(teamRepository.save(team));
    }

    @Transactional
    public void deactivate(UUID id) {

        requireAdmin();

        Team team = findTeam(id);

        team.setActive(false);

        teamRepository.save(team);
    }

    @Transactional
    public TeamMemberResponse addMember(
            UUID teamId,
            UUID employeeId
    ) {

        User actor = currentUserService.requireCurrentUser();

        // Authorization before resource lookup
        authorizeMembershipChange(actor, teamId);

        Team team = findTeam(teamId);

        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(ApiException::notFound);

        if (!Boolean.TRUE.equals(team.getActive())) {
            throw ApiException.conflict(
                    "Inactive teams cannot receive members"
            );
        }

        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw ApiException.conflict(
                    "Inactive employees cannot be added to teams"
            );
        }

        if (teamMemberRepository
                .existsByTeamIdAndEmployeeIdAndRemovedAtIsNull(
                        teamId,
                        employeeId
                )) {
            throw ApiException.conflict(
                    "Employee is already a current team member"
            );
        }

        TeamMember membership = new TeamMember();

        membership.setTeam(team);
        membership.setEmployee(employee);

        return TeamMemberResponse.from(
                teamMemberRepository.save(membership)
        );
    }

    @Transactional
    public void removeMember(
            UUID teamId,
            UUID employeeId
    ) {

        User actor = currentUserService.requireCurrentUser();

        // Authorization before resource lookup
        authorizeMembershipChange(actor, teamId);

        findTeam(teamId);

        TeamMember membership = teamMemberRepository
                .findByTeamIdAndEmployeeIdAndRemovedAtIsNull(
                        teamId,
                        employeeId
                )
                .orElseThrow(ApiException::notFound);

        membership.setRemovedAt(Instant.now());

        teamMemberRepository.save(membership);
    }

    @Transactional(readOnly = true)
    public List<TeamMemberResponse> members(UUID teamId) {

        User actor = currentUserService.requireCurrentUser();

        Team team = findTeam(teamId);

        if (actor.getRole() != Role.ADMIN
                && !Boolean.TRUE.equals(team.getActive())) {
            throw ApiException.notFound();
        }

        return teamMemberRepository
                .findByTeamIdAndRemovedAtIsNull(teamId)
                .stream()
                .map(TeamMemberResponse::from)
                .toList();
    }

    private Team findTeam(UUID id) {

        return teamRepository.findById(id)
                .orElseThrow(ApiException::notFound);
    }

    private void authorizeMembershipChange(
            User actor,
            UUID teamId
    ) {

        if (actor.getRole() == Role.ADMIN) {
            return;
        }

        if (actor.getRole() == Role.PROJECT_MANAGER
                && projectTeamRepository
                .countByTeam_IdAndRemovedAtIsNullAndProject_Manager_IdAndProject_ArchivedAtIsNull(
                        teamId,
                        actor.getId()
                ) > 0) {
            return;
        }

        throw ApiException.forbidden();
    }

    private void requireAdmin() {

        if (currentUserService.requireCurrentUser().getRole()
                != Role.ADMIN) {
            throw ApiException.forbidden();
        }
    }

    private void validatePage(int page, int size) {

        if (page < 0 || size < 1 || size > 100) {
            throw ApiException.badRequest(
                    "Page must be non-negative and size must be between 1 and 100"
            );
        }
    }

    private String trimToNull(String value) {

        return value == null || value.isBlank()
                ? null
                : value.trim();
    }
}
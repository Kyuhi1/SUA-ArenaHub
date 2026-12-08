package si.feri.arenahub.teamservice.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import si.feri.arenahub.teamservice.dto.TeamDTO.*;
import si.feri.arenahub.teamservice.service.TeamService;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/v1")
@SecurityRequirement(name = "bearerAuth")
public class TeamController {
    private final TeamService service;

    public TeamController(TeamService service) {
        this.service = service;
    }

    @GetMapping("/teams")
    public List<TeamSummaryResponse> listTeams() {
        return service.listTeams();
    }

    @GetMapping("/teams/{teamId}")
    public TeamDetailResponse getTeam(@PathVariable UUID teamId) {
        return service.getTeam(teamId);
    }

    @PostMapping("/teams")
    @ResponseStatus(HttpStatus.CREATED)
    public TeamDetailResponse createTeam(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateTeamRequest request
    ) {
        return service.createTeam(request, playerId(jwt), accessToken(jwt));
    }

    @PostMapping("/teams/{teamId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public InvitationResponse createInvitation(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID teamId,
            @Valid @RequestBody CreateInvitationRequest request
    ) {
        return service.createInvitation(
                teamId, request, playerId(jwt), accessToken(jwt)
        );
    }

    @PutMapping("/teams/{teamId}")
    public TeamSummaryResponse updateTeam(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID teamId,
            @Valid @RequestBody UpdateTeamRequest request
    ) {
        return service.updateTeam(teamId, request, playerId(jwt));
    }

    @PutMapping("/teams/{teamId}/members/{playerId}")
    public MemberResponse changeRole(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID teamId,
            @PathVariable UUID playerId,
            @Valid @RequestBody ChangeRoleRequest request
    ) {
        return service.changeRole(teamId, playerId, request, playerId(jwt));
    }

    @PutMapping("/teams/{teamId}/roster-lock")
    public TeamSummaryResponse setRosterLock(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID teamId,
            @RequestBody RosterLockRequest request
    ) {
        return service.setRosterLock(teamId, request, playerId(jwt));
    }

    @PutMapping("/invitations/{invitationId}/accept")
    public MemberResponse acceptInvitation(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID invitationId
    ) {
        return service.acceptInvitation(
                invitationId, playerId(jwt), accessToken(jwt)
        );
    }

    @PutMapping("/invitations/{invitationId}/decline")
    public InvitationResponse declineInvitation(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID invitationId
    ) {
        return service.declineInvitation(invitationId, playerId(jwt));
    }

    @DeleteMapping("/teams/{teamId}/members/{playerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID teamId,
            @PathVariable UUID playerId
    ) {
        service.removeMember(teamId, playerId, playerId(jwt));
    }

    @DeleteMapping("/teams/{teamId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTeam(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID teamId
    ) {
        service.deleteTeam(teamId, playerId(jwt));
    }

    private UUID playerId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    private String accessToken(Jwt jwt) {
        return jwt.getTokenValue();
    }
}

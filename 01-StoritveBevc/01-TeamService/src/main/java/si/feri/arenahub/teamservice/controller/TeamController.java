package si.feri.arenahub.teamservice.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import si.feri.arenahub.teamservice.dto.TeamDTO.*;
import si.feri.arenahub.teamservice.service.TeamService;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/v1")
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
            @Valid @RequestBody CreateTeamRequest request
    ) {
        return service.createTeam(request);
    }

    @PostMapping("/teams/{teamId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public InvitationResponse createInvitation(
            @PathVariable UUID teamId,
            @Valid @RequestBody CreateInvitationRequest request
    ) {
        return service.createInvitation(teamId, request);
    }

    @PutMapping("/teams/{teamId}")
    public TeamSummaryResponse updateTeam(
            @PathVariable UUID teamId,
            @Valid @RequestBody UpdateTeamRequest request
    ) {
        return service.updateTeam(teamId, request);
    }

    @PutMapping("/teams/{teamId}/members/{playerId}")
    public MemberResponse changeRole(
            @PathVariable UUID teamId,
            @PathVariable UUID playerId,
            @Valid @RequestBody ChangeRoleRequest request
    ) {
        return service.changeRole(teamId, playerId, request);
    }

    @PutMapping("/teams/{teamId}/roster-lock")
    public TeamSummaryResponse setRosterLock(
            @PathVariable UUID teamId,
            @RequestBody RosterLockRequest request
    ) {
        return service.setRosterLock(teamId, request);
    }

    @PutMapping("/invitations/{invitationId}/accept")
    public MemberResponse acceptInvitation(
            @PathVariable UUID invitationId
    ) {
        return service.acceptInvitation(invitationId);
    }

    @PutMapping("/invitations/{invitationId}/decline")
    public InvitationResponse declineInvitation(
            @PathVariable UUID invitationId
    ) {
        return service.declineInvitation(invitationId);
    }

    @DeleteMapping("/teams/{teamId}/members/{playerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(
            @PathVariable UUID teamId,
            @PathVariable UUID playerId
    ) {
        service.removeMember(teamId, playerId);
    }

    @DeleteMapping("/teams/{teamId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTeam(@PathVariable UUID teamId) {
        service.deleteTeam(teamId);
    }
}
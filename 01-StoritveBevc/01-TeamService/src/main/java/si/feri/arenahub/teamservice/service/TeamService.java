package si.feri.arenahub.teamservice.service;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import si.feri.arenahub.teamservice.dto.TeamDTO.*;
import si.feri.arenahub.teamservice.client.PlayerAuthClient;
import si.feri.arenahub.teamservice.model.*;
import si.feri.arenahub.teamservice.repository.*;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional
public class TeamService {
    private final TeamRepository teams;
    private final TeamMemberRepository members;
    private final TeamInvitationRepository invitations;
    private final PlayerAuthClient playerAuth;

    public TeamService(
            TeamRepository teams,
            TeamMemberRepository members,
            TeamInvitationRepository invitations,
            PlayerAuthClient playerAuth
    ) {
        this.teams = teams;
        this.members = members;
        this.invitations = invitations;
        this.playerAuth = playerAuth;
    }

    @Transactional(readOnly = true)
    public List<TeamSummaryResponse> listTeams() {
        return teams.findAll(Sort.by("name"))
                .stream()
                .map(this::summary)
                .toList();
    }

    @Transactional(readOnly = true)
    public TeamDetailResponse getTeam(UUID teamId) {
        Team team = findTeam(teamId);
        List<MemberResponse> roster = members.findAllByTeam_Id(teamId)
                .stream()
                .map(m -> new MemberResponse(m.getPlayerId(), m.getRole()))
                .toList();

        return new TeamDetailResponse(
                team.getId(), team.getName(), team.getGame(), team.getMaxSize(),
                team.getWins(), team.getLosses(), team.isRosterLocked(),
                team.getCreatedAt(), roster
        );
    }

    public TeamDetailResponse createTeam(CreateTeamRequest request) {
        String name = request.name().trim();
        String game = request.game().trim().toUpperCase(Locale.ROOT);

        if (teams.existsByNameIgnoreCaseAndGameIgnoreCase(name, game)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "A team with this name already exists for this game"
            );
        }

        playerAuth.requirePlayerExists(request.captainPlayerId());

        Team team = teams.save(new Team(name, game, request.maxSize()));
        members.save(new TeamMember(
                team, request.captainPlayerId(), TeamRole.CAPTAIN
        ));

        return getTeam(team.getId());
    }

    public InvitationResponse createInvitation(
            UUID teamId,
            CreateInvitationRequest request
    ) {
        Team team = findTeam(teamId);
        ensureRosterOpen(team);

        if (request.role() == TeamRole.CAPTAIN) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "An invitation role cannot be CAPTAIN"
            );
        }

        if (members.existsPlayerInGame(team.getGame(), request.playerId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Player already belongs to a team in this game"
            );
        }

        if (invitations.existsByTeam_IdAndPlayerId(teamId, request.playerId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "An invitation already exists for this player"
            );
        }

        playerAuth.requirePlayerExists(request.playerId());

        TeamInvitation invitation = invitations.save(new TeamInvitation(
                team,
                request.playerId(),
                request.role(),
                Instant.now().plus(48, ChronoUnit.HOURS)
        ));

        return invitationResponse(invitation);
    }

    public MemberResponse acceptInvitation(UUID invitationId) {
        TeamInvitation invitation = findInvitation(invitationId);
        ensurePendingAndUnexpired(invitation);

        Team team = invitation.getTeam();
        ensureRosterOpen(team);

        if (members.countByTeam_Id(team.getId()) >= team.getMaxSize()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Team has reached its maximum size"
            );
        }

        if (members.existsPlayerInGame(team.getGame(), invitation.getPlayerId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Player already belongs to a team in this game"
            );
        }

        playerAuth.requirePlayerExists(invitation.getPlayerId());

        members.save(new TeamMember(
                team, invitation.getPlayerId(), invitation.getRole()
        ));
        invitation.setStatus(InvitationStatus.ACCEPTED);
        invitations.save(invitation);

        return new MemberResponse(invitation.getPlayerId(), invitation.getRole());
    }

    public InvitationResponse declineInvitation(UUID invitationId) {
        TeamInvitation invitation = findInvitation(invitationId);
        ensurePendingAndUnexpired(invitation);
        invitation.setStatus(InvitationStatus.DECLINED);
        return invitationResponse(invitations.save(invitation));
    }

    public TeamSummaryResponse updateTeam(
            UUID teamId,
            UpdateTeamRequest request
    ) {
        Team team = findTeam(teamId);
        String name = request.name().trim();

        if (request.maxSize() < members.countByTeam_Id(teamId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Maximum size cannot be smaller than the current roster"
            );
        }

        if (teams.existsByNameIgnoreCaseAndGameIgnoreCaseAndIdNot(
                name, team.getGame(), teamId
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "A team with this name already exists for this game"
            );
        }

        team.setName(name);
        team.setMaxSize(request.maxSize());
        return summary(teams.save(team));
    }

    public TeamSummaryResponse setRosterLock(
            UUID teamId,
            RosterLockRequest request
    ) {
        Team team = findTeam(teamId);
        team.setRosterLocked(request.locked());
        return summary(teams.save(team));
    }

    public MemberResponse changeRole(
            UUID teamId,
            UUID playerId,
            ChangeRoleRequest request
    ) {
        Team team = findTeam(teamId);
        ensureRosterOpen(team);

        TeamMember member = members.findByTeam_IdAndPlayerId(teamId, playerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Team member not found"
                ));

        if (request.role() == TeamRole.CAPTAIN) {
            members.findByTeam_IdAndRole(teamId, TeamRole.CAPTAIN)
                    .filter(captain -> !captain.getId().equals(member.getId()))
                    .ifPresent(captain -> {
                        captain.setRole(TeamRole.PLAYER);
                        members.save(captain);
                    });
        }

        member.setRole(request.role());
        members.save(member);
        return new MemberResponse(playerId, member.getRole());
    }

    public void removeMember(UUID teamId, UUID playerId) {
        Team team = findTeam(teamId);
        ensureRosterOpen(team);

        TeamMember member = members.findByTeam_IdAndPlayerId(teamId, playerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Team member not found"
                ));

        if (member.getRole() == TeamRole.CAPTAIN) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Transfer the captain role before removing the captain"
            );
        }

        members.delete(member);
    }

    public void deleteTeam(UUID teamId) {
        Team team = findTeam(teamId);
        ensureRosterOpen(team);
        invitations.deleteAllByTeam_Id(teamId);
        members.deleteAllByTeam_Id(teamId);
        teams.delete(team);
    }

    private TeamSummaryResponse summary(Team team) {
        return new TeamSummaryResponse(
                team.getId(), team.getName(), team.getGame(), team.getMaxSize(),
                team.getWins(), team.getLosses(), team.isRosterLocked(),
                team.getCreatedAt()
        );
    }

    private InvitationResponse invitationResponse(TeamInvitation invitation) {
        return new InvitationResponse(
                invitation.getId(), invitation.getTeam().getId(),
                invitation.getPlayerId(), invitation.getRole(),
                invitation.getStatus(), invitation.getExpiresAt()
        );
    }

    private Team findTeam(UUID id) {
        return teams.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found")
        );
    }

    private TeamInvitation findInvitation(UUID id) {
        return invitations.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Invitation not found")
        );
    }

    private void ensureRosterOpen(Team team) {
        if (team.isRosterLocked()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "The team roster is locked"
            );
        }
    }

    private void ensurePendingAndUnexpired(TeamInvitation invitation) {
        if (invitation.getStatus() != InvitationStatus.PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Invitation is no longer pending"
            );
        }
        if (!invitation.getExpiresAt().isAfter(Instant.now())) {
            throw new ResponseStatusException(
                    HttpStatus.GONE, "Invitation has expired"
            );
        }
    }
}
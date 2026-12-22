package si.feri.arenahub.teamservice.service;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import si.feri.arenahub.teamservice.client.PlayerAuthClient;
import si.feri.arenahub.teamservice.dto.TeamDTO.*;
import si.feri.arenahub.teamservice.model.*;
import si.feri.arenahub.teamservice.monitoring.ServiceLogger;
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
    private final ServiceLogger logger;

    public TeamService(
            TeamRepository teams,
            TeamMemberRepository members,
            TeamInvitationRepository invitations,
            PlayerAuthClient playerAuth,
            ServiceLogger logger
    ) {
        this.teams = teams;
        this.members = members;
        this.invitations = invitations;
        this.playerAuth = playerAuth;
        this.logger = logger;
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

    public TeamDetailResponse createTeam(
            CreateTeamRequest request,
            UUID actorId,
            String accessToken
    ) {
        if (!request.captainPlayerId().equals(actorId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "The authenticated player must be the team captain"
            );
        }

        String name = request.name().trim();
        String game = request.game().trim().toUpperCase(Locale.ROOT);

        if (teams.existsByNameIgnoreCaseAndGameIgnoreCase(name, game)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A team with this name already exists for this game"
            );
        }

        playerAuth.requirePlayerActive(actorId, accessToken);

        Team team = teams.save(new Team(name, game, request.maxSize()));
        members.save(new TeamMember(team, actorId, TeamRole.CAPTAIN));
        logger.info("Ustvarjena ekipa " + team.getId() + " (" + game + "), kapetan " + actorId);

        return getTeam(team.getId());
    }

    public InvitationResponse createInvitation(
            UUID teamId,
            CreateInvitationRequest request,
            UUID actorId,
            String accessToken
    ) {
        Team team = findTeam(teamId);
        requireCaptain(teamId, actorId);
        ensureRosterOpen(team);

        if (request.role() == TeamRole.CAPTAIN) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "An invitation role cannot be CAPTAIN"
            );
        }

        if (members.countByTeam_Id(teamId) >= team.getMaxSize()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Team has reached its maximum size"
            );
        }

        if (members.existsPlayerInGame(team.getGame(), request.playerId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Player already belongs to a team in this game"
            );
        }

        if (invitations.existsByTeam_IdAndPlayerId(teamId, request.playerId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An invitation already exists for this player"
            );
        }

        playerAuth.requirePlayerActive(request.playerId(), accessToken);

        TeamInvitation invitation = invitations.save(new TeamInvitation(
                team,
                request.playerId(),
                request.role(),
                Instant.now().plus(48, ChronoUnit.HOURS)
        ));
        logger.info("Igralec " + request.playerId() + " povabljen v ekipo " + teamId);

        return invitationResponse(invitation);
    }

    public MemberResponse acceptInvitation(
            UUID invitationId,
            UUID actorId,
            String accessToken
    ) {
        TeamInvitation invitation = findInvitation(invitationId);
        requireInvitee(invitation, actorId);
        ensurePendingAndUnexpired(invitation);

        Team team = invitation.getTeam();
        ensureRosterOpen(team);

        if (members.countByTeam_Id(team.getId()) >= team.getMaxSize()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Team has reached its maximum size"
            );
        }

        if (members.existsPlayerInGame(team.getGame(), invitation.getPlayerId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Player already belongs to a team in this game"
            );
        }

        playerAuth.requirePlayerActive(invitation.getPlayerId(), accessToken);

        members.save(new TeamMember(
                team, invitation.getPlayerId(), invitation.getRole()
        ));
        invitation.setStatus(InvitationStatus.ACCEPTED);
        invitations.save(invitation);
        logger.info("Igralec " + invitation.getPlayerId() + " se je pridružil ekipi " + team.getId());

        return new MemberResponse(invitation.getPlayerId(), invitation.getRole());
    }

    public InvitationResponse declineInvitation(UUID invitationId, UUID actorId) {
        TeamInvitation invitation = findInvitation(invitationId);
        requireInvitee(invitation, actorId);
        ensurePendingAndUnexpired(invitation);
        invitation.setStatus(InvitationStatus.DECLINED);
        return invitationResponse(invitations.save(invitation));
    }

    public TeamSummaryResponse updateTeam(
            UUID teamId,
            UpdateTeamRequest request,
            UUID actorId
    ) {
        Team team = findTeam(teamId);
        requireCaptain(teamId, actorId);
        String name = request.name().trim();

        if (request.maxSize() < members.countByTeam_Id(teamId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Maximum size cannot be smaller than the current roster"
            );
        }

        if (teams.existsByNameIgnoreCaseAndGameIgnoreCaseAndIdNot(
                name, team.getGame(), teamId
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A team with this name already exists for this game"
            );
        }

        team.setName(name);
        team.setMaxSize(request.maxSize());
        return summary(teams.save(team));
    }

    public TeamSummaryResponse setRosterLock(
            UUID teamId,
            RosterLockRequest request,
            UUID actorId
    ) {
        Team team = findTeam(teamId);
        requireCaptain(teamId, actorId);
        team.setRosterLocked(request.locked());
        logger.info("Roster ekipe " + teamId + (request.locked() ? " zaklenjen" : " odklenjen"));
        return summary(teams.save(team));
    }

    public MemberResponse changeRole(
            UUID teamId,
            UUID playerId,
            ChangeRoleRequest request,
            UUID actorId
    ) {
        Team team = findTeam(teamId);
        requireCaptain(teamId, actorId);
        ensureRosterOpen(team);

        TeamMember member = members.findByTeam_IdAndPlayerId(teamId, playerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Team member not found"
                ));

        if (member.getRole() == TeamRole.CAPTAIN
                && request.role() != TeamRole.CAPTAIN) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Transfer the captain role before changing the captain's role"
            );
        }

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

    public void removeMember(UUID teamId, UUID playerId, UUID actorId) {
        Team team = findTeam(teamId);
        ensureRosterOpen(team);

        if (!playerId.equals(actorId)) {
            requireCaptain(teamId, actorId);
        }

        TeamMember member = members.findByTeam_IdAndPlayerId(teamId, playerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Team member not found"
                ));

        if (member.getRole() == TeamRole.CAPTAIN) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Transfer the captain role before removing the captain"
            );
        }

        members.delete(member);
        logger.info("Igralec " + playerId + " odstranjen iz ekipe " + teamId);
    }

    public void deleteTeam(UUID teamId, UUID actorId) {
        Team team = findTeam(teamId);
        requireCaptain(teamId, actorId);
        ensureRosterOpen(team);
        invitations.deleteAllByTeam_Id(teamId);
        members.deleteAllByTeam_Id(teamId);
        teams.delete(team);
        logger.info("Izbrisana ekipa " + teamId);
    }

    private void requireCaptain(UUID teamId, UUID actorId) {
        TeamMember member = members.findByTeam_IdAndPlayerId(teamId, actorId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Only a team captain can perform this action"
                ));

        if (member.getRole() != TeamRole.CAPTAIN) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only a team captain can perform this action"
            );
        }
    }

    private void requireInvitee(TeamInvitation invitation, UUID actorId) {
        if (!invitation.getPlayerId().equals(actorId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the invited player can respond to this invitation"
            );
        }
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

package si.feri.arenahub.teamservice.dto;

import jakarta.validation.constraints.*;
import si.feri.arenahub.teamservice.model.InvitationStatus;
import si.feri.arenahub.teamservice.model.TeamRole;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class TeamDTO {
    private TeamDTO() {
    }

    public record CreateTeamRequest(
            @NotBlank @Size(max = 80) String name,
            @NotBlank @Size(max = 40) String game,
            @Min(2) @Max(100) int maxSize,
            @NotNull UUID captainPlayerId
    ) {
    }

    public record CreateInvitationRequest(
            @NotNull UUID playerId,
            @NotNull TeamRole role
    ) {
    }

    public record UpdateTeamRequest(
            @NotBlank @Size(max = 80) String name,
            @Min(2) @Max(100) int maxSize
    ) {
    }

    public record ChangeRoleRequest(@NotNull TeamRole role) {
    }

    public record RosterLockRequest(boolean locked) {
    }

    public record TeamSummaryResponse(
            UUID id,
            String name,
            String game,
            int maxSize,
            int wins,
            int losses,
            boolean rosterLocked,
            Instant createdAt
    ) {
    }

    public record MemberResponse(UUID playerId, TeamRole role) {
    }

    public record TeamDetailResponse(
            UUID id,
            String name,
            String game,
            int maxSize,
            int wins,
            int losses,
            boolean rosterLocked,
            Instant createdAt,
            List<MemberResponse> members
    ) {
    }

    public record InvitationResponse(
            UUID id,
            UUID teamId,
            UUID playerId,
            TeamRole role,
            InvitationStatus status,
            Instant expiresAt
    ) {
    }
}
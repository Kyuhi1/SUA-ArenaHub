package si.feri.arenahub.playerauth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import si.feri.arenahub.playerauth.model.gameAccount.AccountProvider;
import si.feri.arenahub.playerauth.model.user.UserRole;
import si.feri.arenahub.playerauth.model.user.UserStatus;

import java.time.Instant;
import java.util.UUID;

public class PlayerDTO {
    public PlayerDTO() {}

    public record PlayerProfileResponse(
            UUID id,
            String username,
            String displayName,
            Instant createdAt
    ) {}

    public record AdminPlayerResponse(
            UUID id,
            String username,
            String displayName,
            UserRole userRole,
            UserStatus userStatus,
            boolean profilePublic,
            Instant createdAt
    ) {}

    public record UpdateProfileRequest(
            @NotBlank @Size(max = 80) String displayName,
            boolean profilePublic
    ) {}

    public record UpdateRoleRequest(
            @NotNull UserRole profileRole
    ) {}

    public record UpdateStatusRequest(
            @NotNull UserStatus profileStatus
    ) {}

    public record LinkGameAccountRequest(
            @NotNull AccountProvider provider,
            @NotBlank @Size(max = 100) String externalId,
            @Size(max = 80) String displayName
    ) {}

    public record GameAccountResponse(
            UUID id,
            AccountProvider provider,
            String displayName,
            String externalId,
            Instant createdAt
    ) {}

    public record PlayerStatusResponse(
            UUID playerId,
            UserStatus status,
            boolean active
    ) {}
}

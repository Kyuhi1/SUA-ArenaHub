package si.feri.arenahub.playerauth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public class AuthDTO {
    public AuthDTO() {}

    public record RegisterRequest(
            @NotBlank @Size(min = 3) String username,
            @NotBlank @Size(min = 8, max = 256) String password
    ) {}

    public record LoginRequest(
            @NotBlank String username,
            @NotBlank String password
    ) {}

    public record RefreshRequest(
            @NotBlank String refreshToken
    ) {}

    public record LogoutRequest(
            @NotBlank String refreshToken
    ) {}

    public record AuthResponse(
            String tokenType,
            String accessToken,
            Instant accessExpiresAt,
            String refreshToken,
            Instant refreshExpiresAt,
            UUID playerId,
            String username,
            String role
    ) {}
}

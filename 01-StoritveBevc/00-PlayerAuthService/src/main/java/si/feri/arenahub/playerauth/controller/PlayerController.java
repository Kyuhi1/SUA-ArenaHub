package si.feri.arenahub.playerauth.controller;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import si.feri.arenahub.playerauth.dto.PlayerDTO.AdminPlayerResponse;
import si.feri.arenahub.playerauth.dto.PlayerDTO.GameAccountResponse;
import si.feri.arenahub.playerauth.dto.PlayerDTO.LinkGameAccountRequest;
import si.feri.arenahub.playerauth.dto.PlayerDTO.PlayerProfileResponse;
import si.feri.arenahub.playerauth.dto.PlayerDTO.PlayerStatusResponse;
import si.feri.arenahub.playerauth.dto.PlayerDTO.UpdateProfileRequest;
import si.feri.arenahub.playerauth.dto.PlayerDTO.UpdateRoleRequest;
import si.feri.arenahub.playerauth.dto.PlayerDTO.UpdateStatusRequest;
import si.feri.arenahub.playerauth.service.PlayerService;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/v1/players")
@SecurityRequirement(name = "bearerAuth")
public class PlayerController {
    private final PlayerService players;

    public PlayerController(PlayerService players) {
        this.players = players;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<AdminPlayerResponse> listPlayers() {
        return players.listPlayers();
    }

    @GetMapping("/me")
    public PlayerProfileResponse getMe(@AuthenticationPrincipal Jwt jwt) {
        UUID id = subject(jwt);
        return players.getPlayer(id, id, false);
    }

    @GetMapping("/{playerId}")
    public PlayerProfileResponse getPlayer(
            @PathVariable UUID playerId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID viewerId = subject(jwt);
        return players.getPlayer(playerId, viewerId, isAdmin(jwt));
    }

    @GetMapping("/{playerId}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public PlayerStatusResponse getStatus(@PathVariable UUID playerId) {
        return players.getStatus(playerId);
    }

    @GetMapping("/{playerId}/game-accounts")
    public List<GameAccountResponse> listAccounts(
            @PathVariable UUID playerId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID viewerId = subject(jwt);
        requireSelfOrAdmin(playerId, viewerId, isAdmin(jwt));
        return players.listAccounts(playerId);
    }

    @PostMapping("/me/game-accounts")
    @ResponseStatus(HttpStatus.CREATED)
    public GameAccountResponse linkAccount(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody LinkGameAccountRequest request
    ) {
        return players.linkAccount(subject(jwt), request);
    }

    @PutMapping("/me/profile")
    public PlayerProfileResponse updateProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        UUID id = subject(jwt);
        return players.updateProfile(id, request);
    }

    @PutMapping("/{playerId}/role")
    @PreAuthorize("hasRole('ADMIN')")
    public AdminPlayerResponse updateRole(
            @PathVariable UUID playerId,
            @Valid @RequestBody UpdateRoleRequest request
    ) {
        return players.updateRole(playerId, request.profileRole());
    }

    @PutMapping("/{playerId}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public AdminPlayerResponse updateStatus(
            @PathVariable UUID playerId,
            @Valid @RequestBody UpdateStatusRequest request
    ) {
        return players.updateStatus(playerId, request.profileStatus());
    }

    @DeleteMapping("/me/game-accounts/{accountId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unlinkAccount(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID accountId
    ) {
        players.unlinkGameAccount(subject(jwt), accountId);
    }

    @DeleteMapping("/{playerId}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePlayer(@PathVariable UUID playerId) {
        players.deletePlayer(playerId);
    }

    private UUID subject(Jwt jwt) {
        try {
            return UUID.fromString(jwt.getSubject());
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Invalid token subject");
        }
    }

    private boolean isAdmin(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return roles != null && roles.contains("ADMIN");
    }

    private void requireSelfOrAdmin(
            UUID requestedId,
            UUID viewerId,
            boolean admin
    ) {
        if (!admin && !requestedId.equals(viewerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }
    }
}
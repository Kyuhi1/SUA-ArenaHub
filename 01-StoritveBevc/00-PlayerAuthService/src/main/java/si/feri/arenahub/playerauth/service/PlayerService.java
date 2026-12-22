package si.feri.arenahub.playerauth.service;

import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import si.feri.arenahub.playerauth.dto.PlayerDTO.*;
import si.feri.arenahub.playerauth.model.gameAccount.AccountProvider;
import si.feri.arenahub.playerauth.model.gameAccount.GameAccount;
import si.feri.arenahub.playerauth.model.user.User;
import si.feri.arenahub.playerauth.model.user.UserRole;
import si.feri.arenahub.playerauth.model.user.UserStatus;
import si.feri.arenahub.playerauth.monitoring.ServiceLogger;
import si.feri.arenahub.playerauth.repository.GameAccountRepository;
import si.feri.arenahub.playerauth.repository.UserRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class PlayerService {
    private final UserRepository users;
    private final GameAccountRepository accounts;
    private final AuthService authService;
    private final ServiceLogger logger;

    public PlayerService(
            UserRepository userRepository,
            GameAccountRepository accounts,
            AuthService authService,
            ServiceLogger logger
    ) {
        this.users = userRepository;
        this.accounts = accounts;
        this.authService = authService;
        this.logger = logger;
    }

    @Transactional
    public List<AdminPlayerResponse> listPlayers() {
        return users
                .findAll()
                .stream()
                .map(this::toAdminResponse)
                .toList();
    }

    @Transactional()
    public PlayerProfileResponse getPlayer(
            UUID id,
            UUID viewerId,
            boolean admin
    ) {
        User user = requireUser(id);
        if (!user.isProfilePublic() && !admin && !id.equals(viewerId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Player not found."
            );
        }
        return toProfileResponse(user);
    }

    @Transactional
    public PlayerStatusResponse getStatus(UUID id) {
        User user = requireUser(id);
        return new PlayerStatusResponse(
                user.getId(),
                user.getUserStatus(),
                user.getUserStatus() == UserStatus.ACTIVE
        );
    }

    @Transactional
    public PlayerProfileResponse updateProfile(
            UUID id,
            UpdateProfileRequest request
    ) {
        User user = requireUser(id);
        user.setDisplayName(request.displayName().trim());
        user.setProfilePublic(request.profilePublic());
        return toProfileResponse(user);
    }

    @Transactional
    public AdminPlayerResponse updateRole(UUID id, UserRole role) {
        if (role == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Role is required"
            );
        }

        User user = requireUser(id);
        user.setUserRole(role);
        logger.info("Vloga igralca " + id + " spremenjena v " + role);
        return toAdminResponse(user);
    }

    @Transactional
    public AdminPlayerResponse updateStatus(UUID id, UserStatus status) {
        if (status == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Status is required."
            );
        }

        User user = requireUser(id);
        user.setUserStatus(status);

        if(status != UserStatus.ACTIVE) {
            authService.revokeAllForUser(id);
        }
        logger.info("Status igralca " + id + " spremenjen v " + status);

        return toAdminResponse(user);
    }

    @Transactional
    public List<GameAccountResponse> listAccounts(UUID userId) {
        requireUser(userId);
        return accounts.findAllByUserId(userId)
                .stream()
                .map(this::toGameAccountResponse)
                .toList();
    }

    @Transactional
    public GameAccountResponse linkAccount(
            UUID userId,
            LinkGameAccountRequest request
    ) {
        if (request.provider() == null || request.externalId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Provider and externalId are required"
            );
        }

        String externalId = request.externalId();

        if (request.provider() == AccountProvider.STEAM && !externalId.matches("[0-9]{10,20}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Steam ID format is invalid."
            );
        }

        if (request.provider() == AccountProvider.RIOT && !externalId.matches("^[A-Za-z0-9 _.-]{3,16}#[A-Za-z0-9]{3,5}$")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Riot ID must have the form gameName#tagLine"
            );
        }

        GameAccount account = new GameAccount();
        account.setUser(requireUser(userId));
        account.setAccountProvider(request.provider());
        account.setExternalId(request.externalId());
        account.setDisplayName(request.displayName());

        GameAccount savedAccount = accounts.save(account);
        return toGameAccountResponse(savedAccount);
    }

    @Transactional
    public void unlinkGameAccount(UUID userId, UUID accountId) {
        GameAccount account = accounts.findByIdAndUserId(accountId, userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Game account not found."
                ));
        accounts.delete(account);
    }

    @Transactional
    public void deletePlayer(UUID id) {
        User user = requireUser(id);
        user.setUserStatus(UserStatus.DELETED);
        authService.revokeAllForUser(id);
        logger.info("Igralec " + id + " deaktiviran");
    }

    private User requireUser(UUID uuid) {
        return users.findById(uuid)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Player not found"
                ));
    }

    private PlayerProfileResponse toProfileResponse(User user) {
        return new PlayerProfileResponse(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getCreatedAt()
        );
    }

    private AdminPlayerResponse toAdminResponse(User user) {
        return new AdminPlayerResponse(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getUserRole(),
                user.getUserStatus(),
                user.isProfilePublic(),
                user.getCreatedAt()
        );
    }

    private GameAccountResponse toGameAccountResponse(GameAccount gameAccount) {
        return new GameAccountResponse(
                gameAccount.getId(),
                gameAccount.getAccountProvider(),
                gameAccount.getDisplayName(),
                gameAccount.getExternalId(),
                gameAccount.getCreatedAt()
        );
    }
}

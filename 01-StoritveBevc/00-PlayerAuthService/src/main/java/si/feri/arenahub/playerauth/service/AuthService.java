package si.feri.arenahub.playerauth.service;

import jakarta.transaction.Transactional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import si.feri.arenahub.playerauth.config.JwtKeyProperties;
import si.feri.arenahub.playerauth.model.session.RefreshSession;
import si.feri.arenahub.playerauth.model.user.User;
import si.feri.arenahub.playerauth.model.user.UserRole;
import si.feri.arenahub.playerauth.model.user.UserStatus;
import si.feri.arenahub.playerauth.monitoring.ServiceLogger;
import si.feri.arenahub.playerauth.repository.RefreshSessionRepository;
import si.feri.arenahub.playerauth.repository.UserRepository;
import si.feri.arenahub.playerauth.dto.AuthDTO.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import com.nimbusds.jose.jwk.RSAKey;
import java.time.Instant;
import java.util.*;

@Service
public class AuthService {
    private final UserRepository users;
    private final RefreshSessionRepository sessions;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwtEncoder;
    private final JwtKeyProperties jwtKeyProperties;
    private final RSAKey rsaKey;
    private final ServiceLogger logger;
    private final SecureRandom random = new SecureRandom();

    public AuthService(
            UserRepository users,
            RefreshSessionRepository sessions,
            PasswordEncoder passwords,
            JwtEncoder jwtEncoder,
            JwtKeyProperties jwtKeyProperties,
            RSAKey rsaKey,
            ServiceLogger logger
    ) {
        this.users = users;
        this.sessions = sessions;
        this.passwords = passwords;
        this.jwtEncoder = jwtEncoder;
        this.jwtKeyProperties = jwtKeyProperties;
        this.rsaKey = rsaKey;
        this.logger = logger;
    }

    @Transactional
    public AuthResponse register(RegisterRequest registerRequest) {
        validatePasswordByLength(registerRequest.password());
        String username = canonicalUsername(registerRequest.username());

        if (users.findByUsername(username).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username already exists."
            );
        }

        User user = new User();
        user.setUsername(username);
        user.setDisplayName(registerRequest.username().trim());
        user.setPasswordHash(passwords.encode(registerRequest.password()));
        user.setUserRole(UserRole.PLAYER);
        user.setUserStatus(UserStatus.ACTIVE);

        try {
            users.saveAndFlush(user);
        } catch(DataIntegrityViolationException exception) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username already exists."
            );
        }
        logger.info("Registriran nov igralec " + user.getId());
        return createTokenPair(user, UUID.randomUUID());
    }

    @Transactional
    public Optional<AuthResponse> login(LoginRequest loginRequest) {
        if (loginRequest.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            return Optional.empty();
        }

        return users.findByUsername(canonicalUsername(loginRequest.username()))
                .filter(user -> user.getUserStatus() == UserStatus.ACTIVE)
                .filter(user -> passwords.matches(
                        loginRequest.password(), user.getPasswordHash()
                ))
                .map(user -> createTokenPair(user, UUID.randomUUID()));
    }

    @Transactional
    public Optional<AuthResponse> refresh(String rawToken) {
        Optional<RefreshSession> found = sessions.findByTokenHashForUpdate(hash(rawToken));

        if (found.isEmpty()) {
            return Optional.empty();
        }

        RefreshSession oldSession = found.get();

        // Reuse of a rotated token revokes every remaining token in its family.
        if (oldSession.getRevokedAt() != null) {
            logger.warn("Ponovna uporaba refresh žetona igralca " + oldSession.getUser().getId()
                    + ", seje te prijave so preklicane");
            revokeFamily(oldSession.getFamilyId());
            return Optional.empty();
        }

        if (!oldSession.getExpiresAt().isAfter(Instant.now()) || oldSession.getUser().getUserStatus() != UserStatus.ACTIVE) {
            oldSession.setRevokedAt(Instant.now());
            revokeFamily(oldSession.getFamilyId());
            return Optional.empty();
        }

        oldSession.setRevokedAt(Instant.now());
        return Optional.of(createTokenPair(
                oldSession.getUser(), oldSession.getFamilyId()
        ));
    }

    @Transactional
    public void logout(String rawToken) {
        sessions.findByTokenHashForUpdate(hash(rawToken)).ifPresent(session -> {
            if (session.getRevokedAt() == null) {
                session.setRevokedAt(Instant.now());
                revokeFamily(session.getFamilyId());
            }
        });
    }

    @Transactional
    public void revokeAllForUser(UUID userId) {
        Instant now = Instant.now();
        sessions.findAllByUserIdAndRevokedAtIsNull(userId)
                .forEach(session -> session.setRevokedAt(now));
    }

    private void revokeFamily(UUID familyId) {
        Instant now = Instant.now();
        sessions.findAllByFamilyIdAndRevokedAtIsNull(familyId)
                .forEach(session -> session.setRevokedAt(now));
    }

    private AuthResponse createTokenPair(User user, UUID familyId) {
        Instant now = Instant.now();
        Instant accessExpiry = now.plus(jwtKeyProperties.accessTtl());
        Instant refreshExpiry = now.plus(jwtKeyProperties.refreshTtl());

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(jwtKeyProperties.issuer())
                .subject(user.getId().toString())
                .claim("name", user.getUsername())
                .claim("roles", List.of(user.getUserRole().name()))
                .issuedAt(now)
                .expiresAt(accessExpiry)
                .build();

        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256)
                .keyId(rsaKey.getKeyID())
                .build();

        String accessToken = jwtEncoder.encode(
                JwtEncoderParameters.from(header, claims)).getTokenValue();

        String refreshToken = generateRefreshToken();

        RefreshSession session = new RefreshSession();
        session.setUser(user);
        session.setTokenHash(hash(refreshToken));
        session.setFamilyId(familyId);
        session.setExpiresAt(refreshExpiry);
        sessions.save(session);

        return new AuthResponse(
                "Bearer",
                accessToken,
                accessExpiry,
                refreshToken,
                refreshExpiry,
                user.getId(),
                user.getUsername(),
                user.getUserRole().name()
        );
    }

    private String generateRefreshToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(digest);
        } catch(NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private String canonicalUsername(String username) {
        return username.trim().toLowerCase(Locale.ROOT);
    }

    private void validatePasswordByLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Password cannot exceed 72 UTF-8 bytes when using BCrypt"
            );
        }
    }
}

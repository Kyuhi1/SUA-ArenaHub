package si.feri.arenahub.playerauth.config;

import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import si.feri.arenahub.playerauth.model.user.UserStatus;
import si.feri.arenahub.playerauth.repository.UserRepository;

import java.util.UUID;

public class UserStatusJwtValidator implements OAuth2TokenValidator<Jwt> {
    private final UserRepository users;

    public UserStatusJwtValidator(UserRepository users) {
        this.users = users;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        try {
            return users.findStatusById(UUID.fromString(jwt.getSubject()))
                    .filter(status -> status == UserStatus.ACTIVE)
                    .map(status -> OAuth2TokenValidatorResult.success())
                    .orElseGet(() -> OAuth2TokenValidatorResult.failure(
                            new OAuth2Error("invalid_token", "Player account is not active or no longer exists", null)
                    ));
        } catch(IllegalArgumentException exception) {
            return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Invalid player subject", null));
        }
    }
}

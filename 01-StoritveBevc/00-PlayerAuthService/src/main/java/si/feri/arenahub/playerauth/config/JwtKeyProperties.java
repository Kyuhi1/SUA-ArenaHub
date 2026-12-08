package si.feri.arenahub.playerauth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "security.jwt")
public record JwtKeyProperties(
        String issuer,
        String privateKeyLocation,
        String publicKeyLocation,
        String keyId,
        Duration accessTtl,
        Duration refreshTtl
) {}

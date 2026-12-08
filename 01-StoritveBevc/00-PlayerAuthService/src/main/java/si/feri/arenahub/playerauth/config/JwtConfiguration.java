package si.feri.arenahub.playerauth.config;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import si.feri.arenahub.playerauth.repository.UserRepository;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

@Configuration
public class JwtConfiguration {
    private final RSAKey rsaKey;

    JwtConfiguration(
       JwtKeyProperties jwtKeyProperties,
       ResourceLoader resourceLoader
    ) {
        try {
            RSAPublicKey rsaPublicKey = (RSAPublicKey) KeyFactory.getInstance("RSA")
                    .generatePublic(new X509EncodedKeySpec(
                            readPem(resourceLoader.getResource(
                                    jwtKeyProperties.publicKeyLocation()), "PUBLIC KEY")));

            RSAPrivateKey rsaPrivateKey = (RSAPrivateKey) KeyFactory.getInstance("RSA")
                    .generatePrivate(new PKCS8EncodedKeySpec(
                            readPem(resourceLoader.getResource(
                                    jwtKeyProperties.privateKeyLocation()), "PRIVATE KEY")));

            this.rsaKey = new RSAKey.Builder(rsaPublicKey)
                    .privateKey(rsaPrivateKey)
                    .keyID(jwtKeyProperties.keyId())
                    .build();
        } catch(Exception exception) {
            throw new IllegalStateException("Could not load JWT RSA keys", exception);
        }
    }

    @Bean
    RSAKey rsaKey() {
        return rsaKey;
    }

    @Bean
    JwtEncoder jwtEncoder() {
        JWKSource<SecurityContext> jwkSource =
                ((jwkSelector, context) -> jwkSelector.select(new JWKSet(rsaKey)));
        return new NimbusJwtEncoder(jwkSource);
    }

    @Bean
    JwtDecoder jwtDecoder(
            JwtKeyProperties jwtKeyProperties,
            UserRepository users
    ) throws JOSEException {
        NimbusJwtDecoder decoder = NimbusJwtDecoder
                .withPublicKey(rsaKey.toRSAPublicKey())
                .signatureAlgorithm(SignatureAlgorithm.RS256)
                .build();

        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(jwtKeyProperties.issuer()),
                new UserStatusJwtValidator(users)
        ));

        return decoder;

    }

    private static byte[] readPem(
            Resource resource,
            String label
    ) throws Exception {
        try(InputStream input = resource.getInputStream()) {
            String pem = new String(input.readAllBytes(), StandardCharsets.US_ASCII)
                    .replace("-----BEGIN " + label + "-----", "")
                    .replace("-----END " + label + "-----", "")
                    .replaceAll("\\s", "");
            return Base64.getDecoder().decode(pem);
        }
    }
}

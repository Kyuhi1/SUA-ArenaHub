package si.feri.arenahub.playerauth.config;

import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@SecurityScheme(
        name = "bearerAuth",
        type = SecuritySchemeType.HTTP,
        scheme = "bearer",
        bearerFormat = "JWT"
)
public class OpenApiConfiguration {
    @Bean
    OpenAPI playerAuthOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Player & Auth Service API")
                        .version("v1")
                        .description("Player profiles, authentication, roles and linked game accounts.")
                );
    }
}

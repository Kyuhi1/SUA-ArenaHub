package si.feri.arenahub.statusmonitor.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfiguration {
    @Bean
    OpenAPI statusMonitorOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Status Monitor API")
                        .version("v1")
                        .description("Heartbeats of ArenaHub services and their current status.")
                );
    }
}

package si.feri.arenahub.statusmonitor.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

// Frontend stanje bere neposredno iz brskalnika, z drugega naslova.
@Configuration
public class WebConfiguration implements WebMvcConfigurer {
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/heartbeat/**")
                .allowedOrigins("*")
                .allowedMethods("GET");
    }
}

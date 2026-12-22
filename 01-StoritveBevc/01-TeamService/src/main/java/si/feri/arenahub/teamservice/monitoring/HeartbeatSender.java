package si.feri.arenahub.teamservice.monitoring;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.List;
import java.util.Map;

// Vsakih 30 s preveri, ali se storitev odziva, in stanje pošlje v Status Monitor vsakega člana ekipe.
@Component
public class HeartbeatSender {
    private final RestClient http;
    private final String application;
    private final String healthUrl;
    private final List<String> heartbeatUrls;

    public HeartbeatSender(
            @Value("${arenahub.application-name}") String application,
            @Value("${server.port:8080}") int port,
            @Value("${HEARTBEAT_URL_KUHAR:}") String urlKuhar,
            @Value("${HEARTBEAT_URL_BEVC:}") String urlBevc,
            @Value("${HEARTBEAT_URL_BRUNEC:}") String urlBrunec
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(10));

        this.http = RestClient.builder()
                .requestFactory(new BufferingClientHttpRequestFactory(factory)) // telo z Content-Length, ne po kosih
                .build();
        this.application = application;
        this.healthUrl = "http://localhost:" + port + "/v3/api-docs"; // enako kot healthcheck v compose
        this.heartbeatUrls = List.of(urlKuhar, urlBevc, urlBrunec);
    }

    @Scheduled(initialDelay = 30000, fixedDelay = 30000)
    public void sendHeartbeats() {
        long start = System.currentTimeMillis();
        String status = checkHealth();
        long duration = System.currentTimeMillis() - start;

        for (String url : heartbeatUrls) {
            send(url, status, duration);
        }
    }

    private String checkHealth() {
        try {
            http.get()
                    .uri(healthUrl)
                    .retrieve()
                    .toBodilessEntity();
            return "UP";
        } catch (RestClientException exception) {
            return "DOWN";
        }
    }

    private void send(String url, String status, long duration) {
        if (url.isBlank()) {
            return; // član še nima svojega Status Monitorja v oblaku
        }

        try {
            http.post()
                    .uri(url)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "imeStoritve", application,
                            "status", status,
                            "odzivniCasMs", duration
                    ))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException exception) {
            System.out.println("Heartbeat ni poslan na " + url + ": " + exception.getMessage());
        }
    }
}

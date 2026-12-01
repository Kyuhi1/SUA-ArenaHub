package si.feri.arenahub.teamservice.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Component
public class PlayerAuthClient {
    private final RestClient client;

    public PlayerAuthClient(
            @Value("${services.player-auth.base-url:http://localhost:8080}")
            String baseUrl
    ) {
        this.client = RestClient.builder()
                .baseUrl(baseUrl)
                .build();
    }

    public void requirePlayerExists(UUID playerId) {
        try {
            client.get()
                    .uri("/v1/players/{playerId}", playerId)
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.NotFound exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Player does not exist in Player & Auth Service"
            );
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Player & Auth Service is unavailable"
            );
        }
    }
}
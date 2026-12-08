package si.feri.arenahub.teamservice.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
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

    public void requirePlayerActive(UUID playerId, String accessToken) {
        try {
            client.get()
                    .uri("/v1/players/{playerId}/status", playerId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.NotFound exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Player does not exist in Player & Auth Service"
            );
        } catch (HttpClientErrorException.Unauthorized exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Player Auth rejected the access token"
            );
        } catch (HttpClientErrorException.Forbidden exception) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Not permitted to check this player"
            );
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Could not check player with Player & Auth Service"
            );
        }
    }
}
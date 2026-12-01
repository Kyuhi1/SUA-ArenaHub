using System.Text.Json;
using System.Text.Json.Serialization;

namespace TournamentService.Clients;

/// <summary>Zahteva za ustvarjanje tekme v Match Service (FastAPI, snake_case).</summary>
public record CreateMatchRequest(
    [property: JsonPropertyName("tournament_id")] Guid TournamentId,
    [property: JsonPropertyName("round")] int Round,
    [property: JsonPropertyName("game")] string Game,
    [property: JsonPropertyName("team_a_id")] Guid TeamAId,
    [property: JsonPropertyName("team_b_id")] Guid TeamBId);

/// <summary>Del odgovora Match Service, ki ga potrebujemo: ID ustvarjene tekme.</summary>
public record CreatedMatch([property: JsonPropertyName("id")] Guid Id);

/// <summary>Klient za Match Service (Tilen Brunec), pogodba: POST /v1/matches.</summary>
public class MatchClient(HttpClient http)
{
    /// <summary>
    /// Ustvari tekmo v Match Service in vrne njen ID.
    /// Ob izpadu storitve ali zavrnjeni zahtevi vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<Guid> CreateMatch(CreateMatchRequest request, CancellationToken ct)
    {
        try
        {
            using var response = await http.PostAsJsonAsync("v1/matches", request, ct);
            response.EnsureSuccessStatusCode();

            var created = await response.Content.ReadFromJsonAsync<CreatedMatch>(ct)
                          ?? throw new JsonException("Prazen odgovor Match Service.");
            return created.Id;
        }
        // če je zahtevo prekinil naš odjemalec, to ni izpad Match Service
        catch (Exception e) when (!ct.IsCancellationRequested
                                  && e is HttpRequestException      // ni povezave ali odgovor ni 2xx
                                      or TaskCanceledException     // časovna omejitev
                                      or JsonException             // neveljaven JSON
                                      or NotSupportedException     // odgovor ni JSON
                                      or InvalidOperationException) // naslov storitve ni nastavljen
        {
            throw new ServiceUnavailableException("Match Service", e);
        }
    }
}

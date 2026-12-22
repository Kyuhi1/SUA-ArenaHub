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
public class MatchClient
{
    private readonly HttpClient http;

    public MatchClient(HttpClient http)
    {
        this.http = http;
    }

    /// <summary>
    /// Ustvari tekmo v Match Service in vrne njen ID.
    /// Ob izpadu storitve ali zavrnjeni zahtevi vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<Guid> CreateMatch(CreateMatchRequest request)
    {
        try
        {
            HttpResponseMessage response = await http.PostAsJsonAsync("v1/matches", request);
            response.EnsureSuccessStatusCode();

            CreatedMatch? created = await response.Content.ReadFromJsonAsync<CreatedMatch>();
            return created!.Id;
        }
        catch (Exception e)
        {
            throw new ServiceUnavailableException("Match Service", e);
        }
    }
}

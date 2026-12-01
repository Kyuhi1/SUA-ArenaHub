using System.Text.Json;
using System.Text.Json.Serialization;

namespace TournamentService.Clients;

/// <summary>
/// Del odgovora Rating Service, ki ga potrebujemo (FastAPI, snake_case); ostala polja se prezrejo.
/// Rating je double, da pogodba podpira tako Elo kot Glicko-2.
/// </summary>
public record TeamRating(
    [property: JsonPropertyName("entity_id")] long EntityId,
    [property: JsonPropertyName("rating")] double Rating);

/// <summary>Klient za Rating Service (Tilen Brunec), pogodba: GET /v1/ratings?game=&amp;teamIds=1,2,3.</summary>
public class RatingClient(HttpClient http)
{
    /// <summary>
    /// Vrne slovar teamId → rating za podane ekipe (Rating Service za neznane ekipe vrne 1000).
    /// Ob izpadu storitve ali zavrnjeni zahtevi vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<Dictionary<string, double>> GetRatings(string game, IEnumerable<string> teamIds, CancellationToken ct)
    {
        try
        {
            var url = $"v1/ratings?game={Uri.EscapeDataString(game)}&teamIds={Uri.EscapeDataString(string.Join(',', teamIds))}";
            var ratings = await http.GetFromJsonAsync<List<TeamRating>>(url, ct) ?? [];

            // zanka namesto ToDictionary: podvojen ID v tujem odgovoru ne sme povzročiti 500
            var result = new Dictionary<string, double>();
            foreach (var r in ratings) result[r.EntityId.ToString()] = r.Rating;
            return result;
        }
        // če je zahtevo prekinil naš odjemalec, to ni izpad Rating Service
        catch (Exception e) when (!ct.IsCancellationRequested
                                  && e is HttpRequestException      // ni povezave ali odgovor ni 2xx
                                      or TaskCanceledException     // časovna omejitev
                                      or JsonException             // neveljaven JSON
                                      or NotSupportedException     // odgovor ni JSON
                                      or InvalidOperationException) // naslov storitve ni nastavljen
        {
            throw new ServiceUnavailableException("Rating Service", e);
        }
    }
}

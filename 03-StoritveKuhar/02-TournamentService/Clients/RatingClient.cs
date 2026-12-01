using System.Text.Json;

namespace TournamentService.Clients;

/// <summary>Rating ekipe; double, da pogodba podpira tako Elo kot Glicko-2.</summary>
public record TeamRating(string TeamId, double Rating);

/// <summary>Klient za Rating Service (Tilen Brunec), pogodba: GET /v1/ratings?game=&amp;teamIds=T1,T2.</summary>
public class RatingClient(HttpClient http)
{
    /// <summary>
    /// Vrne slovar teamId → rating za podane ekipe; ekip brez ratinga Rating Service ne vrne.
    /// Ob izpadu storitve vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<Dictionary<string, double>> GetRatings(string game, IEnumerable<string> teamIds, CancellationToken ct)
    {
        try
        {
            var url = $"v1/ratings?game={Uri.EscapeDataString(game)}&teamIds={Uri.EscapeDataString(string.Join(',', teamIds))}";
            var ratings = await http.GetFromJsonAsync<List<TeamRating>>(url, ct) ?? [];

            // zanka namesto ToDictionary: podvojen teamId v tujem odgovoru ne sme povzročiti 500
            var result = new Dictionary<string, double>();
            foreach (var r in ratings) result[r.TeamId] = r.Rating;
            return result;
        }
        // če je zahtevo prekinil naš odjemalec, to ni izpad Rating Service
        catch (Exception e) when (!ct.IsCancellationRequested
                                  && e is HttpRequestException or TaskCanceledException or JsonException)
        {
            throw new ServiceUnavailableException("Rating Service", e);
        }
    }
}

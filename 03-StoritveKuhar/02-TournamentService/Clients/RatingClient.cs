using System.Text.Json;

namespace TournamentService.Clients;

// Pogodba Rating Service (dogovor z ekipo): GET /v1/ratings?game=&teamIds=T1,T2
public record TeamRating(string TeamId, double Rating);

public class RatingClient(HttpClient http)
{
    // teamId → rating; ekip brez ratinga Rating Service ne vrne
    public async Task<Dictionary<string, double>> GetRatings(string game, IEnumerable<string> teamIds, CancellationToken ct)
    {
        try
        {
            var url = $"v1/ratings?game={Uri.EscapeDataString(game)}&teamIds={Uri.EscapeDataString(string.Join(',', teamIds))}";
            var ratings = await http.GetFromJsonAsync<List<TeamRating>>(url, ct) ?? [];

            var result = new Dictionary<string, double>();
            foreach (var r in ratings) result[r.TeamId] = r.Rating;
            return result;
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException)
        {
            throw new ServiceUnavailableException("Rating Service", e);
        }
    }
}
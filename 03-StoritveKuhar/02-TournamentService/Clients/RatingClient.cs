using System.Text.Json.Serialization;

namespace TournamentService.Clients;

/// <summary>
/// Del odgovora Rating Service, ki ga potrebujemo (FastAPI, snake_case); ostala polja se prezrejo.
/// Rating je double, da pogodba podpira tako Elo kot Glicko-2.
/// </summary>
public record TeamRating(
    [property: JsonPropertyName("entity_id")] Guid EntityId,
    [property: JsonPropertyName("rating")] double Rating);

/// <summary>Klient za Rating Service (Tilen Brunec), pogodba: GET /v1/ratings?game=&amp;teamIds={uuid},{uuid}.</summary>
public class RatingClient
{
    private readonly HttpClient http;

    public RatingClient(HttpClient http)
    {
        this.http = http;
    }

    /// <summary>
    /// Vrne slovar teamId → rating za podane ekipe (Rating Service za neznane ekipe vrne 1000).
    /// Ob izpadu storitve ali zavrnjeni zahtevi vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<Dictionary<Guid, double>> GetRatings(string game, List<Guid> teamIds)
    {
        try
        {
            string url = $"v1/ratings?game={Uri.EscapeDataString(game)}&teamIds={string.Join(",", teamIds)}";
            List<TeamRating>? ratings = await http.GetFromJsonAsync<List<TeamRating>>(url);

            Dictionary<Guid, double> result = new Dictionary<Guid, double>();
            foreach (TeamRating rating in ratings!)
            {
                result[rating.EntityId] = rating.Rating;
            }
            return result;
        }
        catch (Exception e)
        {
            throw new ServiceUnavailableException("Rating Service", e);
        }
    }
}

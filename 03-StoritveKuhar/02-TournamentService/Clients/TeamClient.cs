using System.Net;
using System.Text.Json;

namespace TournamentService.Clients;

/// <summary>Del odgovora Team Service, ki ga potrebujemo (igra ekipe); ostala polja se prezrejo.</summary>
public record TeamRoster(string Game);

/// <summary>
/// Klient za Team Service (Patrik Bevc), pogodba: GET /v1/teams/{teamId} (ID ekipe je UUID).
/// Team Service zahteva JWT, zato klient posreduje glavo Authorization prejete zahteve.
/// </summary>
public class TeamClient(HttpClient http, IHttpContextAccessor context)
{
    /// <summary>
    /// Vrne podatke ekipe ali null, če ekipa ne obstaja (404 ali 400).
    /// Če žeton uporabnika manjka ali ni veljaven, vrže <see cref="UnauthorizedAccessException"/>.
    /// Ob izpadu storitve vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<TeamRoster?> GetRoster(Guid teamId, CancellationToken ct)
    {
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, $"v1/teams/{teamId}");
            var auth = context.HttpContext?.Request.Headers.Authorization.ToString();
            if (!string.IsNullOrEmpty(auth)) request.Headers.TryAddWithoutValidation("Authorization", auth);
            using var response = await http.SendAsync(request, ct);
            if (response.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.BadRequest) return null;
            if (response.StatusCode == HttpStatusCode.Unauthorized) throw new UnauthorizedAccessException();

            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<TeamRoster>(ct);
        }
        // če je zahtevo prekinil naš odjemalec, to ni izpad Team Service
        catch (Exception e) when (!ct.IsCancellationRequested
                                  && e is HttpRequestException      // ni povezave ali odgovor ni 2xx
                                      or TaskCanceledException     // časovna omejitev
                                      or JsonException             // neveljaven JSON
                                      or NotSupportedException     // odgovor ni JSON
                                      or InvalidOperationException) // naslov storitve ni nastavljen
        {
            throw new ServiceUnavailableException("Team Service", e);
        }
    }
}

using System.Net;
using System.Text.Json;

namespace TournamentService.Clients;

/// <summary>
/// Del odgovora Team Service, ki ga potrebujemo; ostala polja (tudi teamId, ki je lahko število ali niz)
/// se prezrejo, zato sprememba tipa ID-ja pri Team Service naše storitve ne pokvari.
/// </summary>
public record TeamRoster(string Name, string Game);

/// <summary>Klient za Team Service (Patrik Bevc), pogodba: GET /v1/teams/{teamId}/roster.</summary>
public class TeamClient(HttpClient http)
{
    /// <summary>
    /// Vrne podatke ekipe ali null, če ekipa ne obstaja (404).
    /// Ob izpadu storitve vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<TeamRoster?> GetRoster(string teamId, CancellationToken ct)
    {
        try
        {
            using var response = await http.GetAsync($"v1/teams/{Uri.EscapeDataString(teamId)}/roster", ct);
            if (response.StatusCode == HttpStatusCode.NotFound) return null;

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

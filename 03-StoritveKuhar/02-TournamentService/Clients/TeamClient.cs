using System.Net;
using System.Text.Json;

namespace TournamentService.Clients;

// Pogodba Team Service (dogovor z ekipo): GET /v1/teams/{teamId}/roster
public record TeamRoster(string TeamId, string Name, string Game, List<TeamMember> Members);
public record TeamMember(string PlayerId, string Role);

public class TeamClient(HttpClient http)
{
    // null = ekipa ne obstaja (404); izpad storitve = ServiceUnavailableException
    public async Task<TeamRoster?> GetRoster(string teamId, CancellationToken ct)
    {
        try
        {
            using var response = await http.GetAsync($"v1/teams/{Uri.EscapeDataString(teamId)}/roster", ct);
            if (response.StatusCode == HttpStatusCode.NotFound) return null;

            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<TeamRoster>(ct);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException)
        {
            throw new ServiceUnavailableException("Team Service", e);
        }
    }
}
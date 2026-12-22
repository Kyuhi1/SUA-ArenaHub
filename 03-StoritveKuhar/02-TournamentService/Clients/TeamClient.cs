using System.Net;

namespace TournamentService.Clients;

/// <summary>Del odgovora Team Service, ki ga potrebujemo (igra ekipe); ostala polja se prezrejo.</summary>
public record TeamRoster(string Game);

/// <summary>
/// Klient za Team Service (Patrik Bevc), pogodba: GET /v1/teams/{teamId} (ID ekipe je UUID).
/// Team Service zahteva JWT, zato klient posreduje glavo Authorization prejete zahteve.
/// </summary>
public class TeamClient
{
    private readonly HttpClient http;
    private readonly IHttpContextAccessor context;

    public TeamClient(HttpClient http, IHttpContextAccessor context)
    {
        this.http = http;
        this.context = context;
    }

    /// <summary>
    /// Vrne podatke ekipe ali null, če ekipa ne obstaja (404 ali 400).
    /// Če žeton uporabnika manjka ali ni veljaven, vrže <see cref="UnauthorizedAccessException"/>.
    /// Ob izpadu storitve vrže <see cref="ServiceUnavailableException"/>.
    /// </summary>
    public async Task<TeamRoster?> GetRoster(Guid teamId)
    {
        HttpRequestMessage request = new HttpRequestMessage(HttpMethod.Get, "v1/teams/" + teamId);
        string token = context.HttpContext!.Request.Headers.Authorization.ToString();
        if (token != "")
        {
            request.Headers.TryAddWithoutValidation("Authorization", token);
        }

        try
        {
            HttpResponseMessage response = await http.SendAsync(request);
            if (response.StatusCode == HttpStatusCode.NotFound || response.StatusCode == HttpStatusCode.BadRequest)
            {
                return null;
            }
            if (response.StatusCode == HttpStatusCode.Unauthorized)
            {
                throw new UnauthorizedAccessException();
            }

            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<TeamRoster>();
        }
        catch (UnauthorizedAccessException)
        {
            throw; // ni izpad storitve
        }
        catch (Exception e)
        {
            throw new ServiceUnavailableException("Team Service", e);
        }
    }
}

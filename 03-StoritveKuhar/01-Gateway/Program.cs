using System.Text.Json;
using Scalar.AspNetCore;

// Gateway – edina vstopna točka za Frontend: usmerja /api/* na storitve ekipe (YARP)
// in združi podatke več storitev za pregled turnirja.
const string CorrelationId = "X-Correlation-ID";
var builder = WebApplication.CreateBuilder(args);

// Usmerjanje: poti in naslovi storitev so v appsettings.json (ReverseProxy).
builder.Services.AddReverseProxy().LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// API: napake v obliki ProblemDetails, pogodba OpenAPI, health.
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();

// CORS za razvojni strežnik Vite (v Dockerju Frontend kliče Gateway prek istega izvora).
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader().AllowAnyMethod().WithExposedHeaders(CorrelationId)));

// Klienta za agregacijo: naslov je isti kot pri usmerjanju, časovna omejitev 2 s (dogovor ekipe).
AddServiceClient("tournament");
AddServiceClient("match");

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors();

// Korelacijski ID: prevzame X-Correlation-ID ali ustvari novega, ga posreduje storitvam
// (YARP prenese glave zahteve) in vrne v odgovoru – en klic je sledljiv skozi vse loge.
app.Use(async (ctx, next) =>
{
    var id = ctx.Request.Headers[CorrelationId].FirstOrDefault() ?? Guid.NewGuid().ToString();
    ctx.Request.Headers[CorrelationId] = id;
    ctx.Response.Headers[CorrelationId] = id;
    using (app.Logger.BeginScope(new Dictionary<string, object> { [CorrelationId] = id }))
        await next();
});

app.MapOpenApi();            // pogodba: /openapi/v1.json
app.MapScalarApiReference(); // dokumentacija: /scalar
app.MapHealthChecks("/health");

// Agregacija: turnir (Tournament Service) + njegove tekme (Match Service) v enem klicu.
// Če Match Service ni dosegljiv, vrne turnir z matches = null (delno delovanje namesto napake).
app.MapGet("/api/tournaments/{id:guid}/overview", async (Guid id, HttpContext ctx, IHttpClientFactory http) =>
{
    var cid = ctx.Request.Headers[CorrelationId].ToString();
    var tournament = await GetJson(http.CreateClient("tournament"), $"v1/tournaments/{id}", cid);
    if (tournament.Status != StatusCodes.Status200OK)
        return Results.Problem(statusCode: tournament.Status, title: "Turnir ni na voljo.");
    var matches = await GetJson(http.CreateClient("match"), $"v1/matches?tournament_id={id}", cid);
    return Results.Ok(new { tournament = tournament.Body, matches = matches.Body });
})
.WithName("GetTournamentOverview")
.WithSummary("Pregled turnirja: podatki turnirja in njegove tekme.")
.Produces(StatusCodes.Status200OK)
.ProducesProblem(StatusCodes.Status404NotFound)
.ProducesProblem(StatusCodes.Status503ServiceUnavailable);

app.MapReverseProxy();

app.Run();

// GET z JSON odgovorom; izpad ali časovna omejitev storitve → 503 brez telesa.
static async Task<(int Status, JsonElement? Body)> GetJson(HttpClient client, string path, string cid)
{
    try
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, path);
        req.Headers.Add(CorrelationId, cid);
        using var res = await client.SendAsync(req);
        if (!res.IsSuccessStatusCode) return ((int)res.StatusCode, null);
        return (200, await res.Content.ReadFromJsonAsync<JsonElement>());
    }
    catch (Exception e) when (e is HttpRequestException or TaskCanceledException or InvalidOperationException)
    {
        return (StatusCodes.Status503ServiceUnavailable, null);
    }
}

void AddServiceClient(string cluster) =>
    builder.Services.AddHttpClient(cluster, client =>
    {
        if (Uri.TryCreate(builder.Configuration[$"ReverseProxy:Clusters:{cluster}:Destinations:d1:Address"], UriKind.Absolute, out var address))
            client.BaseAddress = address;
        client.Timeout = TimeSpan.FromSeconds(2);
    });

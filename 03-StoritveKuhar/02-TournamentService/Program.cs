using ArenaHub.Heartbeat;
using ArenaHub.Logging;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;
using TournamentService.Clients;
using TournamentService.Data;
using TournamentService.Services;

// Tournament Service – upravlja turnirje, prijave ekip in bracket (REST + PostgreSQL).
var builder = WebApplication.CreateBuilder(args);

// Beleženje: v konzolo in v RabbitMQ (mapa Logging).
builder.Logging.ClearProviders();
builder.Services.AddHttpContextAccessor();
builder.Services.AddSingleton<LogQueue>();
builder.Services.AddSingleton<ILoggerProvider, RabbitMqLoggerProvider>();
builder.Services.AddHostedService<LogSender>();

builder.Services.AddHostedService<HeartbeatSender>(); // javlja stanje v Status Monitor

// API: controllerji, napake v obliki ProblemDetails (RFC 9457) in pogodba OpenAPI.
builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();

// Podatki: PostgreSQL prek EF Core; testni podatki samo, če je vklopljen SeedTestData.
var seedTestData = builder.Configuration.GetValue<bool>("SeedTestData");
builder.Services.AddDbContext<TournamentDb>(o => o
    .UseNpgsql(builder.Configuration.GetConnectionString("TournamentDb"))
    .UseSeeding((db, _) => { if (seedTestData) TestData.Seed(db); }));
builder.Services.AddHealthChecks().AddDbContextCheck<TournamentDb>();

// Storitve drugih članov ekipe.
AddServiceClient<TeamClient>("Team");
AddServiceClient<RatingClient>("Rating");
AddServiceClient<MatchClient>("Match");
builder.Services.AddScoped<BracketProgress>();

var app = builder.Build();

// Ob zagonu ustvari tabele, če še ne obstajajo (brez migracij, dokler shema ni stabilna).
using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<TournamentDb>().Database.EnsureCreated();
}

app.UseMiddleware<RequestLoggingMiddleware>(); // correlation ID in log vsake zahteve
app.UseExceptionHandler();   // nepričakovana izjema → 500 brez internih podrobnosti
app.UseStatusCodePages();    // prazni odgovori 4xx/5xx → ProblemDetails

app.MapOpenApi();            // pogodba: /openapi/v1.json
app.MapScalarApiReference(); // dokumentacija: /scalar
app.MapHealthChecks("/health");
app.MapControllers();

app.Run();

// Registrira typed HttpClient za storitev drugega člana: naslov iz nastavitve Services:{name},
// časovna omejitev 2 s (dogovor ekipe: vsak sinhroni klic ima omejitev).
// Klient posreduje X-Correlation-ID trenutne zahteve.
// Brez veljavnega naslova klient ostane nenastavljen in vsak klic šteje kot izpad storitve –
// Tournament Service zato deluje tudi, če druga storitev ni nastavljena ali ne obstaja.
void AddServiceClient<TClient>(string name) where TClient : class =>
    builder.Services.AddHttpClient<TClient>((sp, client) =>
    {
        HttpContext? context = sp.GetRequiredService<IHttpContextAccessor>().HttpContext;
        if (context != null)
        {
            string correlationId = context.Request.Headers["X-Correlation-ID"].ToString();
            client.DefaultRequestHeaders.TryAddWithoutValidation("X-Correlation-ID", correlationId);
        }
        if (Uri.TryCreate(builder.Configuration[$"Services:{name}"], UriKind.Absolute, out var address))
            client.BaseAddress = address;
        client.Timeout = TimeSpan.FromSeconds(2);
    });

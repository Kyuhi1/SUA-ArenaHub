using Scalar.AspNetCore;
using Microsoft.EntityFrameworkCore;
using TournamentService.Data;
using TournamentService.Clients;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddProblemDetails();   // vse napake v obliki RFC 9457
builder.Services.AddOpenApi();          // pogodba: /openapi/v1.json

// Klient ekipe
builder.Services.AddHttpClient<TeamClient>(c =>
{
    c.BaseAddress = new Uri(builder.Configuration["Services:Team"]!);
    c.Timeout = TimeSpan.FromSeconds(2); // dogovor: vsak sinhroni klic ima časovno omejitev
});
builder.Services.AddHealthChecks().AddDbContextCheck<TournamentDb>();

// Ocenjevanje
builder.Services.AddHttpClient<RatingClient>(c =>
{
    c.BaseAddress = new Uri(builder.Configuration["Services:Rating"]!);
    c.Timeout = TimeSpan.FromSeconds(2);
});

var seedTestData = builder.Configuration.GetValue<bool>("SeedTestData");

builder.Services.AddDbContext<TournamentDb>(o => o
    .UseNpgsql(builder.Configuration.GetConnectionString("TournamentDb"))
    .UseSeeding((db, _) => { if (seedTestData) TestData.Seed(db); }));

var app = builder.Build();

// ustvari tabele, če še ne obstajajo (brez migracij – shema še ni stabilna)
using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<TournamentDb>().Database.EnsureCreated();
}

app.UseExceptionHandler();   // nepričakovana izjema → 500 ProblemDetails (brez stack trace)
app.UseStatusCodePages();    // prazen 404/405 ... → ProblemDetails

app.MapOpenApi();
app.MapScalarApiReference(); // UI: /scalar
app.MapHealthChecks("/health");
app.MapControllers();

app.Run();
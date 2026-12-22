using ArenaHub.Heartbeat;
using LogService;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;

// Log Service – ob klicu prenese loge iz RabbitMQ v svojo bazo in jih vrača po datumih.
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<LogDb>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("LogDb")));
builder.Services.AddHealthChecks().AddDbContextCheck<LogDb>();
builder.Services.AddHostedService<HeartbeatSender>(); // javlja stanje v Status Monitor

var app = builder.Build();

// ob zagonu ustvari tabelo, če še ne obstaja
using (var scope = app.Services.CreateScope())
{
    LogDb db = scope.ServiceProvider.GetRequiredService<LogDb>();
    db.Database.EnsureCreated();
}

app.UseExceptionHandler();
app.UseStatusCodePages();
app.MapOpenApi();            // pogodba: /openapi/v1.json
app.MapScalarApiReference(); // dokumentacija: /scalar
app.MapHealthChecks("/health");
app.MapControllers();

app.Run();

using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddProblemDetails();   // vse napake v obliki RFC 9457
builder.Services.AddOpenApi();          // pogodba: /openapi/v1.json
builder.Services.AddHealthChecks();

var app = builder.Build();

app.UseExceptionHandler();   // nepričakovana izjema → 500 ProblemDetails (brez stack trace)
app.UseStatusCodePages();    // prazen 404/405 ... → ProblemDetails

app.MapOpenApi();
app.MapScalarApiReference(); // UI: /scalar
app.MapHealthChecks("/health");
app.MapControllers();

app.Run();
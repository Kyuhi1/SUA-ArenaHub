using System.Text.Json;
using LogService;
using Microsoft.EntityFrameworkCore;
using RabbitMQ.Client;
using RabbitMQ.Client.Exceptions;
using Scalar.AspNetCore;

// Log Service – ob klicu prenese loge iz RabbitMQ v svojo bazo in jih vrača po datumih.
const string Exchange = "arenahub.logs";
const string Queue = "arenahub.logging";
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<LogDb>(o => o.UseNpgsql(builder.Configuration.GetConnectionString("LogDb")));
builder.Services.AddHealthChecks().AddDbContextCheck<LogDb>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<LogDb>().Database.EnsureCreated();
}

app.UseExceptionHandler();
app.UseStatusCodePages();
app.MapOpenApi();            // pogodba: /openapi/v1.json
app.MapScalarApiReference(); // dokumentacija: /scalar
app.MapHealthChecks("/health");

app.MapPost("/logs", async (LogDb db, IConfiguration config) =>
{
    try
    {
        await using var connection = await new ConnectionFactory { Uri = new Uri(config["RabbitMq"]!) }.CreateConnectionAsync();
        await using var channel = await connection.CreateChannelAsync();
        await channel.ExchangeDeclareAsync(Exchange, ExchangeType.Fanout, durable: true);
        var queue = await channel.QueueDeclareAsync(Queue, durable: true, exclusive: false, autoDelete: false);
        await channel.QueueBindAsync(Queue, Exchange, routingKey: "");

        // prenese sporočila, ki so v vrsti ob klicu; novejša ostanejo za naslednji klic
        ulong lastTag = 0;
        for (var left = queue.MessageCount; left > 0; left--)
        {
            var message = await channel.BasicGetAsync(Queue, autoAck: false);
            if (message is null) break;
            db.Logs.Add(JsonSerializer.Deserialize<LogEntry>(message.Body.Span, JsonSerializerOptions.Web)!);
            lastTag = message.DeliveryTag;
        }

        // iz vrste jih odstrani šele, ko so shranjena v bazi
        var saved = await db.SaveChangesAsync();
        if (saved > 0) await channel.BasicAckAsync(lastTag, multiple: true);
        app.Logger.LogInformation("Prenesenih logov: {Saved}", saved);
        return Results.Ok(new { saved });
    }
    catch (BrokerUnreachableException e)
    {
        app.Logger.LogError(e, "RabbitMQ ni dosegljiv");
        return Results.Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: "RabbitMQ ni dosegljiv");
    }
})
.WithSummary("Prenese vse loge iz RabbitMQ in jih shrani v bazo.");

app.MapGet("/logs/{datumOd}/{datumDo}", (DateOnly datumOd, DateOnly datumDo, LogDb db) =>
{
    var from = datumOd.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
    var to = datumDo.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc).AddDays(1);
    return db.Logs.AsNoTracking().Where(l => l.Timestamp >= from && l.Timestamp < to).OrderBy(l => l.Timestamp).ToListAsync();
})
.WithSummary("Logi med datumoma (yyyy-MM-dd, UTC), vključno z obema dnevoma.");

app.MapDelete("/logs", async (LogDb db) =>
{
    await db.Logs.ExecuteDeleteAsync();
    return Results.NoContent();
})
.WithSummary("Izbriše vse loge iz baze.");

app.Run();

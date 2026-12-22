using System.Diagnostics;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.Http.Extensions;
using RabbitMQ.Client;

namespace ArenaHub.Logging;

/// <summary>En log; v RabbitMQ potuje kot JSON, v konzoli je ena vrstica.</summary>
public record LogEntry(DateTime Timestamp, string Level, string Url, string CorrelationId, string Application, string Message)
{
    public override string ToString() =>
        $"{Timestamp:yyyy-MM-dd HH:mm:ss,fff} {Level} {Url} Correlation: {CorrelationId} [{Application}] - {Message}";
}

/// <summary>
/// Beleženje storitve: vsak log izpiše v konzolo in ga v ozadju objavi v RabbitMQ.
/// Če RabbitMQ ni dosegljiv, logi čakajo v pomnilniku (največ 10.000), storitev pa deluje naprej.
/// Gateway in Tournament Service imata vsak svojo kopijo te datoteke, ker se gradita neodvisno.
/// </summary>
public class RabbitMqLogger : ILogger, ILoggerProvider
{
    public const string CorrelationHeader = "X-Correlation-ID";
    private const string Exchange = "arenahub.logs";
    private const string Queue = "arenahub.logging";

    private readonly Channel<LogEntry> pending = Channel.CreateBounded<LogEntry>(
        new BoundedChannelOptions(10_000) { FullMode = BoundedChannelFullMode.DropOldest });
    private readonly IHttpContextAccessor http;
    private readonly string application;

    public RabbitMqLogger(IConfiguration config, IHostEnvironment env, IHttpContextAccessor http)
    {
        this.http = http;
        application = env.ApplicationName;
        _ = Publish(new ConnectionFactory { Uri = new Uri(config["RabbitMq"]!), AutomaticRecoveryEnabled = false });
    }

    public void Log<TState>(LogLevel level, EventId id, TState state, Exception? e, Func<TState, Exception?, string> format)
    {
        var request = http.HttpContext?.Request;
        Write(new LogEntry(DateTime.UtcNow,
            level switch { >= LogLevel.Error => "ERROR", LogLevel.Warning => "WARN", _ => "INFO" },
            request?.GetDisplayUrl() ?? "-",
            request?.Headers[CorrelationHeader].FirstOrDefault() ?? "-",
            application,
            e is null ? format(state, e) : $"{format(state, e)} {e}"));
    }

    public void Write(LogEntry entry)
    {
        Console.WriteLine(entry);
        pending.Writer.TryWrite(entry);
    }

    private async Task Publish(ConnectionFactory factory)
    {
        while (true)
        {
            try
            {
                await using var connection = await factory.CreateConnectionAsync();
                await using var channel = await connection.CreateChannelAsync();
                await channel.ExchangeDeclareAsync(Exchange, ExchangeType.Fanout, durable: true);
                await channel.QueueDeclareAsync(Queue, durable: true, exclusive: false, autoDelete: false);
                await channel.QueueBindAsync(Queue, Exchange, routingKey: "");

                while (await pending.Reader.WaitToReadAsync())
                {
                    pending.Reader.TryPeek(out var entry);
                    await channel.BasicPublishAsync(Exchange, routingKey: "", mandatory: false,
                        new BasicProperties { Persistent = true, ContentType = "application/json" },
                        JsonSerializer.SerializeToUtf8Bytes(entry, JsonSerializerOptions.Web));
                    pending.Reader.TryRead(out _); // odstrani šele po objavi
                }
            }
            catch (Exception e)
            {
                Console.WriteLine($"RabbitMQ ni dosegljiv, nov poskus čez 5 s: {e.Message}");
                await Task.Delay(TimeSpan.FromSeconds(5));
            }
        }
    }

    public ILogger CreateLogger(string category) => this;
    public bool IsEnabled(LogLevel level) => true;
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public void Dispose() { }
}

public static class LoggingExtensions
{
    /// <summary>Privzeto beleženje zamenja z RabbitMqLogger.</summary>
    public static void AddRabbitMqLogging(this WebApplicationBuilder builder)
    {
        builder.Logging.ClearProviders();
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddSingleton<RabbitMqLogger>();
        builder.Services.AddSingleton<ILoggerProvider>(sp => sp.GetRequiredService<RabbitMqLogger>());
    }

    /// <summary>Prevzame X-Correlation-ID ali ustvari novega in zabeleži vsako zahtevo (razen /health).</summary>
    public static void UseRequestLogging(this WebApplication app) => app.Use(async (ctx, next) =>
    {
        if (string.IsNullOrEmpty(ctx.Request.Headers[RabbitMqLogger.CorrelationHeader]))
            ctx.Request.Headers[RabbitMqLogger.CorrelationHeader] = Guid.NewGuid().ToString();

        var start = Stopwatch.GetTimestamp();
        await next();
        if (ctx.Request.Path == "/health") return;

        var status = ctx.Response.StatusCode;
        app.Logger.Log(status >= 500 ? LogLevel.Error : status >= 400 ? LogLevel.Warning : LogLevel.Information,
            "{Method} → {Status} ({Ms:F0} ms)", ctx.Request.Method, status, Stopwatch.GetElapsedTime(start).TotalMilliseconds);
    });
}

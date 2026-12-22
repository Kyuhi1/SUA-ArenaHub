using Microsoft.AspNetCore.Http.Extensions;

namespace ArenaHub.Logging;

// ASP.NET prek tega razreda dobi naš logger.
public class RabbitMqLoggerProvider : ILoggerProvider
{
    private readonly RabbitMqLogger logger;

    public RabbitMqLoggerProvider(LogQueue queue, IHttpContextAccessor http, IHostEnvironment environment)
    {
        logger = new RabbitMqLogger(queue, http, environment.ApplicationName);
    }

    public ILogger CreateLogger(string categoryName)
    {
        return logger;
    }

    public void Dispose()
    {
    }
}

// Vsak klic logger.LogInformation(...), LogWarning(...) in LogError(...) konča v metodi Log.
public class RabbitMqLogger : ILogger
{
    private readonly LogQueue queue;
    private readonly IHttpContextAccessor http;
    private readonly string application;

    public RabbitMqLogger(LogQueue queue, IHttpContextAccessor http, string application)
    {
        this.queue = queue;
        this.http = http;
        this.application = application;
    }

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
        Func<TState, Exception?, string> formatter)
    {
        LogEntry log = new LogEntry();
        log.Timestamp = DateTime.UtcNow;
        log.Application = application;

        log.Level = "INFO";
        if (logLevel == LogLevel.Warning)
        {
            log.Level = "WARN";
        }
        if (logLevel == LogLevel.Error || logLevel == LogLevel.Critical)
        {
            log.Level = "ERROR";
        }

        log.Message = formatter(state, exception);
        if (exception != null)
        {
            log.Message += " " + exception;
        }

        // logi ob zagonu storitve ne pripadajo nobeni zahtevi
        log.Url = "-";
        log.CorrelationId = "-";
        if (http.HttpContext != null)
        {
            log.Url = http.HttpContext.Request.GetDisplayUrl();
            log.CorrelationId = http.HttpContext.Request.Headers["X-Correlation-ID"].ToString();
        }

        queue.Add(log);
    }

    public bool IsEnabled(LogLevel logLevel)
    {
        return true;
    }

    public IDisposable? BeginScope<TState>(TState state) where TState : notnull
    {
        return null;
    }
}

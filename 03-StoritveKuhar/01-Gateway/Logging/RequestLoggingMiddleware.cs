using System.Diagnostics;

namespace ArenaHub.Logging;

// Poskrbi, da ima vsaka zahteva X-Correlation-ID, in jo zabeleži.
public class RequestLoggingMiddleware
{
    private readonly RequestDelegate next;
    private readonly ILogger<RequestLoggingMiddleware> logger;

    public RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
    {
        this.next = next;
        this.logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        string correlationId = context.Request.Headers["X-Correlation-ID"].ToString();
        if (correlationId == "")
        {
            context.Request.Headers["X-Correlation-ID"] = Guid.NewGuid().ToString();
        }

        Stopwatch stopwatch = Stopwatch.StartNew();
        await next(context); // obdelava zahteve

        if (context.Request.Path == "/health")
        {
            return; // Docker ga kliče vsakih 10 s
        }

        int status = context.Response.StatusCode;
        string message = $"{context.Request.Method} → {status} ({stopwatch.ElapsedMilliseconds} ms)";

        if (status >= 500)
        {
            logger.LogError("{Message}", message);
        }
        else if (status >= 400)
        {
            logger.LogWarning("{Message}", message);
        }
        else
        {
            logger.LogInformation("{Message}", message);
        }
    }
}

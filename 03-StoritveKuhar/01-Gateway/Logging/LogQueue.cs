using System.Collections.Concurrent;

namespace ArenaHub.Logging;

// Logi, ki čakajo na pošiljanje v RabbitMQ. ConcurrentQueue, ker več zahtev beleži hkrati.
public class LogQueue
{
    private const int MaxLogs = 10000; // da ob daljšem izpadu RabbitMQ ne zmanjka pomnilnika

    public ConcurrentQueue<LogEntry> Logs { get; } = new ConcurrentQueue<LogEntry>();

    // Log izpiše v konzolo in ga doda v čakalno vrsto.
    public void Add(LogEntry log)
    {
        string time = log.Timestamp.ToString("yyyy-MM-dd HH:mm:ss,fff");
        Console.WriteLine($"{time} {log.Level} {log.Url} Correlation: {log.CorrelationId} [{log.Application}] - {log.Message}");

        if (Logs.Count < MaxLogs)
        {
            Logs.Enqueue(log);
        }
    }
}

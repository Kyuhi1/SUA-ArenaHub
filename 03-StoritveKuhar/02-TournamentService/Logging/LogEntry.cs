namespace ArenaHub.Logging;

// En log. V RabbitMQ se pošlje kot JSON.
public class LogEntry
{
    public DateTime Timestamp { get; set; }
    public string Level { get; set; } = "";
    public string Url { get; set; } = "";
    public string CorrelationId { get; set; } = "";
    public string Application { get; set; } = "";
    public string Message { get; set; } = "";
}

using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;

namespace LogService;

// Log, kot ga storitve pošljejo v RabbitMQ. Id dodeli baza.
public class LogEntry
{
    [JsonIgnore]
    public long Id { get; set; }
    public DateTime Timestamp { get; set; }
    public string Level { get; set; } = "";
    public string Url { get; set; } = "";
    public string CorrelationId { get; set; } = "";
    public string Application { get; set; } = "";
    public string Message { get; set; } = "";
}

public class LogDb : DbContext
{
    public DbSet<LogEntry> Logs { get; set; }

    public LogDb(DbContextOptions<LogDb> options) : base(options)
    {
    }
}

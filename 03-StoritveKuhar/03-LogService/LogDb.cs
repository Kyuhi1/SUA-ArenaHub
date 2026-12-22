using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;

namespace LogService;

/// <summary>Log, kot ga storitve pošljejo v RabbitMQ (JSON); Id dodeli baza.</summary>
public class LogEntry
{
    [JsonIgnore] public long Id { get; set; }
    public DateTime Timestamp { get; set; }
    public required string Level { get; set; }
    public required string Url { get; set; }
    public required string CorrelationId { get; set; }
    public required string Application { get; set; }
    public required string Message { get; set; }
}

public class LogDb(DbContextOptions<LogDb> options) : DbContext(options)
{
    public DbSet<LogEntry> Logs => Set<LogEntry>();
}

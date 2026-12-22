using Microsoft.EntityFrameworkCore;

namespace StatusMonitor;

// En prejet heartbeat.
public class Heartbeat
{
    public long Id { get; set; }
    public string ImeStoritve { get; set; } = "";
    public string Status { get; set; } = "";
    public int OdzivniCasMs { get; set; }
    public DateTime Cas { get; set; }
}

public class StatusDb : DbContext
{
    public DbSet<Heartbeat> Heartbeats { get; set; }

    public StatusDb(DbContextOptions<StatusDb> options) : base(options)
    {
    }
}

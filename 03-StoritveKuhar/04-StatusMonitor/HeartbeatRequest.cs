using System.ComponentModel.DataAnnotations;

namespace StatusMonitor;

// Telo zahteve POST /heartbeat.
public class HeartbeatRequest
{
    [Required]
    public string ImeStoritve { get; set; } = "";

    [Required]
    public string Status { get; set; } = "";

    public int OdzivniCasMs { get; set; }
}

namespace TournamentService.Models;

/// <summary>
/// Prijava ekipe na turnir. Hrani samo ID ekipe (UUID iz Team Service) – podatki ekipe ostanejo v Team Service.
/// Seed se določi ob startu turnirja.
/// </summary>
public class Registration
{
    public Guid TournamentId { get; set; }
    public Guid TeamId { get; set; }
    public int? Seed { get; set; }
    public DateTimeOffset RegisteredAt { get; set; } = DateTimeOffset.UtcNow;
}

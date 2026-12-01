namespace TournamentService.Models;

/// <summary>
/// Prijava ekipe na turnir. TeamId je ID iz Team Service (neprozoren niz); TeamName je kopija ob prijavi,
/// da prikaz ne potrebuje klica Team Service. Seed se določi ob startu turnirja.
/// </summary>
public class Registration
{
    public Guid TournamentId { get; set; }
    public required string TeamId { get; set; }
    public required string TeamName { get; set; }
    public int? Seed { get; set; }
    public DateTimeOffset RegisteredAt { get; set; } = DateTimeOffset.UtcNow;
}

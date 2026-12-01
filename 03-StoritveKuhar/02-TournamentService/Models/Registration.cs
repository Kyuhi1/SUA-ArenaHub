namespace TournamentService.Models;

public class Registration
{
    public Guid TournamentId { get; set; }
    public required string TeamId { get; set; }
    public required string TeamName { get; set; }
    public int? Seed { get; set; }
    public DateTimeOffset RegisteredAt { get; set; } = DateTimeOffset.UtcNow;
}
namespace TournamentService.Models;

public class Tournament
{
    public Guid Id { get; set; }
    public required string Name { get; set; }
    public required string Game { get; set; }
    public int MinTeams { get; set; }
    public int MaxTeams { get; set; }
    public DateTimeOffset RegistrationDeadline { get; set; }
    public TournamentStatus Status { get; set; } = TournamentStatus.Draft;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<Registration> Registrations { get; set; } = [];
    public List<BracketMatch> Matches { get; set; } = [];
}
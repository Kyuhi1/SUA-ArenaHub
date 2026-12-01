namespace TournamentService.Models;

/// <summary>Turnir in njegov življenjski cikel; vsebuje prijave ekip in tekme bracketa.</summary>
public class Tournament
{
    public Guid Id { get; set; }
    public required string Name { get; set; }
    public required string Game { get; set; }
    public int MinTeams { get; set; }
    public int MaxTeams { get; set; }
    public DateTimeOffset RegistrationDeadline { get; set; }
    public TournamentStatus Status { get; set; } = TournamentStatus.DRAFT;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    // Navigaciji določata tuja ključa in kaskadno brisanje prijav ter tekem.
    public List<Registration> Registrations { get; set; } = [];
    public List<BracketMatch> Matches { get; set; } = [];
}

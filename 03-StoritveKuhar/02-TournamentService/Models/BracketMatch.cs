namespace TournamentService.Models;

public class BracketMatch
{
    public Guid TournamentId { get; set; }
    public int Round { get; set; }
    public int Position { get; set; }
    public string? TeamAId { get; set; }
    public string? TeamBId { get; set; }
    public string? WinnerTeamId { get; set; }
}
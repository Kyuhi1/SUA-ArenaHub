namespace TournamentService.Models;

/// <summary>Tekma v bracketu, določena s krogom in mestom; TeamBId = null pomeni bye.</summary>
public class BracketMatch
{
    public Guid TournamentId { get; set; }
    public int Round { get; set; }
    public int Position { get; set; }
    public string? TeamAId { get; set; }
    public string? TeamBId { get; set; }
    public string? WinnerTeamId { get; set; }
}

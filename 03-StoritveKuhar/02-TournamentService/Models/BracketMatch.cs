namespace TournamentService.Models;

/// <summary>
/// Tekma v bracketu, določena s krogom in mestom; TeamBId = null pomeni bye.
/// MatchId je ID tekme v Match Service (null za bye ali če Match Service ob startu ni bil dosegljiv).
/// </summary>
public class BracketMatch
{
    public Guid TournamentId { get; set; }
    public int Round { get; set; }
    public int Position { get; set; }
    public Guid? TeamAId { get; set; }
    public Guid? TeamBId { get; set; }
    public Guid? WinnerTeamId { get; set; }
    public Guid? MatchId { get; set; }
}

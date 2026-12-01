using TournamentService.Models;

namespace TournamentService.Dtos;

/// <summary>Tekma bracketa; TeamBId = null pomeni bye (TeamA takoj napreduje), MatchId je ID tekme v Match Service.</summary>
public record BracketMatchResponse(int Round, int Position, Guid? TeamAId, Guid? TeamBId, Guid? WinnerTeamId, Guid? MatchId);

public static class BracketMapping
{
    /// <summary>Preslika entiteto tekme v odgovor API-ja.</summary>
    public static BracketMatchResponse ToResponse(this BracketMatch m) =>
        new(m.Round, m.Position, m.TeamAId, m.TeamBId, m.WinnerTeamId, m.MatchId);
}

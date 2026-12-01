using TournamentService.Models;

namespace TournamentService.Dtos;

public record BracketMatchResponse(int Round, int Position, string? TeamAId, string? TeamBId, string? WinnerTeamId);

public static class BracketMapping
{
    public static BracketMatchResponse ToResponse(this BracketMatch m) =>
        new(m.Round, m.Position, m.TeamAId, m.TeamBId, m.WinnerTeamId);
}
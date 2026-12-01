using System.ComponentModel.DataAnnotations;
using TournamentService.Models;

namespace TournamentService.Dtos;

public record RegisterTeamRequest
{
    [Required, StringLength(64)]
    public string TeamId { get; init; } = "";
}

public record RegistrationResponse(string TeamId, string TeamName, int? Seed, DateTimeOffset RegisteredAt);

public static class RegistrationMapping
{
    public static RegistrationResponse ToResponse(this Registration r) =>
        new(r.TeamId, r.TeamName, r.Seed, r.RegisteredAt);
}
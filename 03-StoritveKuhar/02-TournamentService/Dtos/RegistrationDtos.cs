using System.ComponentModel.DataAnnotations;
using TournamentService.Models;

namespace TournamentService.Dtos;

/// <summary>Prijava ekipe na turnir; ime ekipe pridobimo iz Team Service.</summary>
public record RegisterTeamRequest
{
    [Required(ErrorMessage = "TeamId je obvezen.")]
    [StringLength(64, ErrorMessage = "TeamId ima lahko največ 64 znakov.")]
    public string TeamId { get; init; } = "";
}

/// <summary>Prijavljena ekipa; Seed je določen šele ob startu turnirja.</summary>
public record RegistrationResponse(string TeamId, string TeamName, int? Seed, DateTimeOffset RegisteredAt);

public static class RegistrationMapping
{
    /// <summary>Preslika entiteto prijave v odgovor API-ja.</summary>
    public static RegistrationResponse ToResponse(this Registration r) =>
        new(r.TeamId, r.TeamName, r.Seed, r.RegisteredAt);
}

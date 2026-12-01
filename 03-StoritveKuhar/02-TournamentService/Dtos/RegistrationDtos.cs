using TournamentService.Models;

namespace TournamentService.Dtos;

/// <summary>Prijava ekipe na turnir; TeamId je UUID ekipe iz Team Service.</summary>
public record RegisterTeamRequest
{
    public required Guid TeamId { get; init; }
}

/// <summary>Prijavljena ekipa; Seed je določen šele ob startu turnirja.</summary>
public record RegistrationResponse(Guid TeamId, int? Seed, DateTimeOffset RegisteredAt);

public static class RegistrationMapping
{
    /// <summary>Preslika entiteto prijave v odgovor API-ja.</summary>
    public static RegistrationResponse ToResponse(this Registration r) =>
        new(r.TeamId, r.Seed, r.RegisteredAt);
}

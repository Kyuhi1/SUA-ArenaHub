using System.ComponentModel.DataAnnotations;
using TournamentService.Models;

namespace TournamentService.Dtos;

// Zahteva za ustvarjanje (POST) in urejanje (PUT) turnirja.
public record TournamentRequest : IValidatableObject
{
    [Required, StringLength(100, MinimumLength = 3)]
    public string Name { get; init; } = "";

    [Required, StringLength(50)]
    public string Game { get; init; } = "";

    [Range(2, 64)]
    public int MinTeams { get; init; }

    [Range(2, 64)]
    public int MaxTeams { get; init; }

    public DateTimeOffset RegistrationDeadline { get; init; }

    // pravila, ki zajemajo več polj
    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (MinTeams > MaxTeams)
            yield return new("MinTeams ne sme biti večji od MaxTeams.", [nameof(MinTeams)]);
        if (RegistrationDeadline <= DateTimeOffset.UtcNow)
            yield return new("Rok prijave mora biti v prihodnosti.", [nameof(RegistrationDeadline)]);
    }

    public void ApplyTo(Tournament t)
    {
        t.Name = Name.Trim();
        t.Game = Game.Trim();
        t.MinTeams = MinTeams;
        t.MaxTeams = MaxTeams;
        t.RegistrationDeadline = RegistrationDeadline.ToUniversalTime(); // PostgreSQL timestamptz zahteva UTC
    }
}

public record ChangeStatusRequest
{
    public required TournamentStatus Status { get; init; }
}

public record TournamentResponse(
    Guid Id,
    string Name,
    string Game,
    int MinTeams,
    int MaxTeams,
    DateTimeOffset RegistrationDeadline,
    TournamentStatus Status,
    DateTimeOffset CreatedAt);

public static class TournamentMapping
{
    public static TournamentResponse ToResponse(this Tournament t) =>
        new(t.Id, t.Name, t.Game, t.MinTeams, t.MaxTeams, t.RegistrationDeadline, t.Status, t.CreatedAt);
}
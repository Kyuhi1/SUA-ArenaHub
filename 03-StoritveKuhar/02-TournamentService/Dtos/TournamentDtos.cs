using System.ComponentModel.DataAnnotations;
using TournamentService.Models;

namespace TournamentService.Dtos;

/// <summary>Podatki turnirja pri ustvarjanju (POST) in urejanju (PUT).</summary>
public record TournamentRequest : IValidatableObject
{
    [Required(ErrorMessage = "Ime je obvezno.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Ime mora imeti od 3 do 100 znakov.")]
    public string Name { get; init; } = "";

    [Required(ErrorMessage = "Igra je obvezna.")]
    [StringLength(50, ErrorMessage = "Igra ima lahko največ 50 znakov.")]
    public string Game { get; init; } = "";

    [Range(2, 64, ErrorMessage = "MinTeams mora biti med 2 in 64.")]
    public int MinTeams { get; init; }

    [Range(2, 64, ErrorMessage = "MaxTeams mora biti med 2 in 64.")]
    public int MaxTeams { get; init; }

    public DateTimeOffset RegistrationDeadline { get; init; }

    /// <summary>Pravila, ki zajemajo več polj; izvedejo se, ko so posamezna polja veljavna.</summary>
    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (MinTeams > MaxTeams)
            yield return new("MinTeams ne sme biti večji od MaxTeams.", [nameof(MinTeams)]);
        if (RegistrationDeadline <= DateTimeOffset.UtcNow)
            yield return new("Rok prijave mora biti v prihodnosti.", [nameof(RegistrationDeadline)]);
    }

    /// <summary>Prenese podatke zahteve v entiteto; rok pretvori v UTC, ker ga timestamptz zahteva.</summary>
    public void ApplyTo(Tournament tournament)
    {
        tournament.Name = Name.Trim();
        tournament.Game = Games.Normalize(Game); // skupni zapis iger (npr. "CS2", "LEAGUE OF LEGENDS")
        tournament.MinTeams = MinTeams;
        tournament.MaxTeams = MaxTeams;
        tournament.RegistrationDeadline = RegistrationDeadline.ToUniversalTime();
    }
}

/// <summary>Želeno novo stanje turnirja; polje je obvezno, sicer odgovor 400.</summary>
public record ChangeStatusRequest
{
    public required TournamentStatus Status { get; init; }
}

/// <summary>Turnir, kot ga vidijo odjemalci (brez navigacijskih lastnosti entitete).</summary>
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
    /// <summary>Preslika entiteto turnirja v odgovor API-ja.</summary>
    public static TournamentResponse ToResponse(this Tournament t) =>
        new(t.Id, t.Name, t.Game, t.MinTeams, t.MaxTeams, t.RegistrationDeadline, t.Status, t.CreatedAt);
}

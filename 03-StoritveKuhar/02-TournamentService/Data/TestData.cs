using Microsoft.EntityFrameworkCore;
using TournamentService.Models;

namespace TournamentService.Data;

/// <summary>
/// Testni podatki za razvoj in predstavitev; vklopi jih nastavitev SeedTestData.
/// Imena turnirjev, iger in ID-ji ekip se ujemajo z dogovorjeno tabelo ekipe (02-StoritveBrunec/README.md).
/// </summary>
public static class TestData
{
    /// <summary>
    /// V prazno bazo vstavi tri turnirje v različnih stanjih. FERI CS2 Winter Cup ima že prijavljeni
    /// ekipi 1 (Natus Vincere) in 2 (FaZe Clan), zato ga je mogoče takoj začeti.
    /// </summary>
    public static void Seed(DbContext db)
    {
        if (db.Set<Tournament>().Any()) return;

        var deadline = DateTimeOffset.UtcNow.AddDays(14);

        db.Set<Tournament>().AddRange(
            new Tournament
            {
                Name = "FERI CS2 Winter Cup", Game = "CS2",
                MinTeams = 2, MaxTeams = 8, RegistrationDeadline = deadline,
                Status = TournamentStatus.REGISTRATION,
                Registrations =
                [
                    new Registration { TeamId = "1", TeamName = "Natus Vincere" },
                    new Registration { TeamId = "2", TeamName = "FaZe Clan" }
                ]
            },
            new Tournament
            {
                Name = "Rocket League LAN Party", Game = "Rocket League",
                MinTeams = 4, MaxTeams = 16, RegistrationDeadline = deadline.AddDays(7)
            },
            new Tournament
            {
                Name = "Maribor LoL League", Game = "League of Legends",
                MinTeams = 4, MaxTeams = 8, RegistrationDeadline = deadline,
                Status = TournamentStatus.CANCELLED
            });

        db.SaveChanges();
    }
}

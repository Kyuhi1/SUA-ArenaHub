using Microsoft.EntityFrameworkCore;
using TournamentService.Models;

namespace TournamentService.Data;

// Testni podatki za razvoj in predstavitev; vklopi jih nastavitev SeedTestData.
public static class TestData
{
    public static void Seed(DbContext db)
    {
        if (db.Set<Tournament>().Any()) return; // samo v prazno bazo

        var deadline = DateTimeOffset.UtcNow.AddDays(14);

        db.Set<Tournament>().AddRange(
            new Tournament
            {
                Name = "FERI CS2 Cup", Game = "CS2",
                MinTeams = 2, MaxTeams = 8, RegistrationDeadline = deadline,
                Status = TournamentStatus.REGISTRATION
            },
            new Tournament
            {
                Name = "Rocket League Winter LAN", Game = "RocketLeague",
                MinTeams = 4, MaxTeams = 16, RegistrationDeadline = deadline.AddDays(7)
            },
            new Tournament
            {
                Name = "LoL študentska liga", Game = "LoL",
                MinTeams = 4, MaxTeams = 8, RegistrationDeadline = deadline,
                Status = TournamentStatus.CANCELLED
            },
            new Tournament
            {
                Name = "FERI CS2 Cup", Game = "CS2",
                MinTeams = 2, MaxTeams = 8, RegistrationDeadline = deadline,
                Status = TournamentStatus.REGISTRATION,
                Registrations =
                [
                    new Registration { TeamId = "T1", TeamName = "Ljubljana Lions" },
                    new Registration { TeamId = "T2", TeamName = "Maribor Mavericks" }
                ]
            }
        );

        db.SaveChanges();
    }
}
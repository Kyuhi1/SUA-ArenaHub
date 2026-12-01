using Microsoft.EntityFrameworkCore;
using TournamentService.Models;

namespace TournamentService.Data;

/// <summary>
/// Testni podatki za razvoj in predstavitev; vklopi jih nastavitev SeedTestData.
/// ID-ji so skupni testni UUID-ji ekipe ArenaHub (tabela v korenskem README), zato se ujemajo z drugimi storitvami.
/// </summary>
public static class TestData
{
    /// <summary>Skupni testni ID ekipe (npr. Team(1) = a0000000-0000-4000-8000-000000000001).</summary>
    private static Guid Team(int number) => Guid.Parse($"a0000000-0000-4000-8000-{number:D12}");

    /// <summary>Skupni testni ID turnirja (npr. Tournament(1) = c0000000-0000-4000-8000-000000000001).</summary>
    private static Guid Tournament(int number) => Guid.Parse($"c0000000-0000-4000-8000-{number:D12}");

    /// <summary>
    /// V prazno bazo vstavi tri turnirje v različnih stanjih. FERI CS2 Winter Cup ima že prijavljeni
    /// ekipi 1 in 2, zato ga je mogoče takoj začeti.
    /// </summary>
    public static void Seed(DbContext db)
    {
        if (db.Set<Tournament>().Any()) return;

        var deadline = DateTimeOffset.UtcNow.AddDays(14);

        db.Set<Tournament>().AddRange(
            new Tournament
            {
                Id = Tournament(1), Name = "FERI CS2 Winter Cup", Game = "CS2",
                MinTeams = 2, MaxTeams = 8, RegistrationDeadline = deadline,
                Status = TournamentStatus.REGISTRATION,
                Registrations =
                [
                    new Registration { TeamId = Team(1) },
                    new Registration { TeamId = Team(2) }
                ]
            },
            new Tournament
            {
                Id = Tournament(2), Name = "Maribor LoL League", Game = "LEAGUE OF LEGENDS",
                MinTeams = 4, MaxTeams = 8, RegistrationDeadline = deadline,
                Status = TournamentStatus.CANCELLED
            },
            new Tournament
            {
                Id = Tournament(3), Name = "Rocket League LAN Party", Game = "ROCKET LEAGUE",
                MinTeams = 4, MaxTeams = 16, RegistrationDeadline = deadline.AddDays(7)
            });

        db.SaveChanges();
    }
}

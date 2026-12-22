using Microsoft.EntityFrameworkCore;
using TournamentService.Models;

namespace TournamentService.Data;

/// <summary>Podatkovni kontekst Tournament Service (lastna baza tournament-db).</summary>
public class TournamentDb : DbContext
{
    public DbSet<Tournament> Tournaments { get; set; }
    public DbSet<Registration> Registrations { get; set; }
    public DbSet<BracketMatch> BracketMatches { get; set; }

    public TournamentDb(DbContextOptions<TournamentDb> options) : base(options)
    {
    }

    /// <summary>Omejitve stolpcev in sestavljeni ključi, ki pravila uveljavijo že v bazi.</summary>
    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Tournament>(e =>
        {
            e.Property(t => t.Name).HasMaxLength(100);
            e.Property(t => t.Game).HasMaxLength(50);
            e.Property(t => t.Status).HasConversion<string>().HasMaxLength(20); // berljivo v bazi
        });

        // Ekipa je na turnir lahko prijavljena samo enkrat.
        model.Entity<Registration>().HasKey(r => new { r.TournamentId, r.TeamId });

        // Na posameznem mestu v krogu je lahko samo ena tekma.
        model.Entity<BracketMatch>().HasKey(m => new { m.TournamentId, m.Round, m.Position });
    }
}

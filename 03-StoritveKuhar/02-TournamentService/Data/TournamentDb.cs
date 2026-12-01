using Microsoft.EntityFrameworkCore;
using TournamentService.Models;

namespace TournamentService.Data;

public class TournamentDb(DbContextOptions<TournamentDb> options) : DbContext(options)
{
    public DbSet<Tournament> Tournaments => Set<Tournament>();
    public DbSet<Registration> Registrations => Set<Registration>();
    public DbSet<BracketMatch> BracketMatches => Set<BracketMatch>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Tournament>(e =>
        {
            e.Property(t => t.Name).HasMaxLength(100);
            e.Property(t => t.Game).HasMaxLength(50);
            e.Property(t => t.Status).HasConversion<string>().HasMaxLength(20);
        });

        // ekipa je lahko na turnir prijavljena samo enkrat
        model.Entity<Registration>().HasKey(r => new { r.TournamentId, r.TeamId });

        // ena tekma na mesto v krogu
        model.Entity<BracketMatch>().HasKey(m => new { m.TournamentId, m.Round, m.Position });
    }
}
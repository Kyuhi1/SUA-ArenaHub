using TournamentService.Models;

namespace TournamentService.Services;

/// <summary>Seeding in generiranje bracketa – čista logika brez baze in HTTP.</summary>
public static class BracketGenerator
{
    // Rating ekipe, ki je Rating Service ne pozna (nova ekipa).
    private const double DefaultRating = 1000;

    /// <summary>
    /// Razvrsti prijave in jim nastavi Seed (1 = najboljši). Z ratingi: od najvišjega navzdol,
    /// pri enakem ratingu naključno. Brez ratingov (null): v celoti naključno.
    /// </summary>
    public static List<Registration> Seed(IEnumerable<Registration> registrations, Dictionary<string, double>? ratings)
    {
        var ordered = ratings is null
            ? registrations.OrderBy(_ => Random.Shared.Next())
            : registrations
                .OrderByDescending(r => ratings.GetValueOrDefault(r.TeamId, DefaultRating))
                .ThenBy(_ => Random.Shared.Next());

        var seeded = ordered.ToList();
        for (var i = 0; i < seeded.Count; i++) seeded[i].Seed = i + 1;
        return seeded;
    }

    /// <summary>
    /// Ustvari 1. krog single elimination za ekipe, urejene po seedu. Velikost bracketa je naslednja
    /// potenca 2; manjkajoča mesta so bye, ki jih dobijo najboljši seedi (TeamB = null, TeamA napreduje).
    /// </summary>
    public static List<BracketMatch> FirstRound(Guid tournamentId, IReadOnlyList<string> seededTeamIds)
    {
        var size = 1;
        while (size < seededTeamIds.Count) size *= 2;

        // Standardni razpored seedov, v vsakem paru je vsota seedov size + 1:
        // [1] → [1,2] → [1,4,2,3] → [1,8,4,5,2,7,3,6]; najboljša dva se lahko srečata šele v finalu.
        var order = new List<int> { 1 };
        while (order.Count < size)
            order = order.SelectMany(s => new[] { s, order.Count * 2 + 1 - s }).ToList();

        var matches = new List<BracketMatch>();
        for (var i = 0; i < size; i += 2)
        {
            var teamA = seededTeamIds[order[i] - 1]; // boljši seed v paru vedno obstaja
            var teamB = order[i + 1] <= seededTeamIds.Count ? seededTeamIds[order[i + 1] - 1] : null;

            matches.Add(new BracketMatch
            {
                TournamentId = tournamentId,
                Round = 1,
                Position = i / 2 + 1,
                TeamAId = teamA,
                TeamBId = teamB,
                WinnerTeamId = teamB is null ? teamA : null
            });
        }
        return matches;
    }
}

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
    public static List<Registration> Seed(IEnumerable<Registration> registrations, Dictionary<Guid, double>? ratings)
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
    public static List<BracketMatch> FirstRound(Guid tournamentId, IReadOnlyList<Guid> seededTeamIds)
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
            Guid? teamB = order[i + 1] <= seededTeamIds.Count ? seededTeamIds[order[i + 1] - 1] : null;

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

    /// <summary>
    /// Tekme naslednjih krogov, za katere sta znana zmagovalca obeh predhodnih tekem in še ne obstajajo:
    /// zmagovalca tekem (r, 2q-1) in (r, 2q) se srečata v tekmi (r+1, q). Ustvari tudi več krogov hkrati,
    /// če se zmagovalci že poznajo (npr. dva bye-a v istem paru).
    /// </summary>
    public static List<BracketMatch> NextMatches(Guid tournamentId, IReadOnlyCollection<BracketMatch> bracket)
    {
        var all = bracket.ToDictionary(m => (m.Round, m.Position));
        var created = new List<BracketMatch>();

        // število tekem v krogu: v 1. krogu size/2, v vsakem naslednjem pol manj; finale ima eno
        for (int round = 1, count = bracket.Count(m => m.Round == 1); count > 1; round++, count /= 2)
        {
            for (var q = 1; q <= count / 2; q++)
            {
                if (all.ContainsKey((round + 1, q))) continue;
                if (!all.TryGetValue((round, 2 * q - 1), out var a) || a.WinnerTeamId is null) continue;
                if (!all.TryGetValue((round, 2 * q), out var b) || b.WinnerTeamId is null) continue;

                var next = new BracketMatch
                {
                    TournamentId = tournamentId, Round = round + 1, Position = q,
                    TeamAId = a.WinnerTeamId, TeamBId = b.WinnerTeamId
                };
                all[(next.Round, next.Position)] = next;
                created.Add(next);
            }
        }
        return created;
    }

    /// <summary>Zmagovalec turnirja: zmagovalec finala (edine tekme zadnjega kroga) ali null, če še ni znan.</summary>
    public static Guid? Champion(IReadOnlyCollection<BracketMatch> bracket)
    {
        var rounds = 1;
        for (var count = bracket.Count(m => m.Round == 1); count > 1; count /= 2) rounds++;
        return bracket.FirstOrDefault(m => m.Round == rounds)?.WinnerTeamId;
    }
}

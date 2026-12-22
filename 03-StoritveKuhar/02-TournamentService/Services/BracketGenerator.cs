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
    public static List<Registration> Seed(List<Registration> registrations, Dictionary<Guid, double>? ratings)
    {
        List<Registration> seeded = registrations.OrderBy(r => Random.Shared.Next()).ToList();
        if (ratings != null)
        {
            // ekipe z enakim ratingom ostanejo v naključnem vrstnem redu
            seeded = seeded.OrderByDescending(r => ratings.GetValueOrDefault(r.TeamId, DefaultRating)).ToList();
        }

        for (int i = 0; i < seeded.Count; i++)
        {
            seeded[i].Seed = i + 1;
        }
        return seeded;
    }

    /// <summary>
    /// Ustvari 1. krog single elimination za prijave, urejene po seedu. Velikost bracketa je naslednja
    /// potenca 2; manjkajoča mesta so bye, ki jih dobijo najboljši seedi (TeamB = null, TeamA napreduje).
    /// </summary>
    public static List<BracketMatch> FirstRound(Guid tournamentId, List<Registration> seeded)
    {
        int size = 1;
        while (size < seeded.Count)
        {
            size *= 2;
        }

        // Standardni razpored seedov, v vsakem paru je vsota seedov enaka:
        // [1] → [1,2] → [1,4,2,3] → [1,8,4,5,2,7,3,6]; najboljša dva se lahko srečata šele v finalu.
        List<int> order = new List<int> { 1 };
        while (order.Count < size)
        {
            int sum = order.Count * 2 + 1;
            List<int> next = new List<int>();
            foreach (int seed in order)
            {
                next.Add(seed);
                next.Add(sum - seed);
            }
            order = next;
        }

        List<BracketMatch> matches = new List<BracketMatch>();
        for (int i = 0; i < size; i += 2)
        {
            BracketMatch match = new BracketMatch();
            match.TournamentId = tournamentId;
            match.Round = 1;
            match.Position = i / 2 + 1;
            match.TeamAId = seeded[order[i] - 1].TeamId; // boljši seed v paru vedno obstaja

            if (order[i + 1] <= seeded.Count)
            {
                match.TeamBId = seeded[order[i + 1] - 1].TeamId;
            }
            else
            {
                match.WinnerTeamId = match.TeamAId; // bye
            }
            matches.Add(match);
        }
        return matches;
    }

    /// <summary>
    /// Nove tekme naslednjih krogov: zmagovalca sosednjih tekem (1. in 2., 3. in 4. ...) se srečata
    /// v naslednjem krogu. Tekma nastane, ko sta znana oba zmagovalca in še ne obstaja.
    /// </summary>
    public static List<BracketMatch> NextMatches(Guid tournamentId, List<BracketMatch> bracket)
    {
        List<BracketMatch> created = new List<BracketMatch>();
        foreach (BracketMatch first in bracket)
        {
            if (first.Position % 2 == 0)
            {
                continue; // par obravnavamo pri prvi tekmi
            }

            BracketMatch? second = Find(bracket, first.Round, first.Position + 1);
            if (first.WinnerTeamId == null || second == null || second.WinnerTeamId == null)
            {
                continue;
            }

            int round = first.Round + 1;
            int position = (first.Position + 1) / 2;
            if (Find(bracket, round, position) != null)
            {
                continue;
            }

            BracketMatch next = new BracketMatch();
            next.TournamentId = tournamentId;
            next.Round = round;
            next.Position = position;
            next.TeamAId = first.WinnerTeamId;
            next.TeamBId = second.WinnerTeamId;
            created.Add(next);
        }
        return created;
    }

    /// <summary>Zmagovalec turnirja: zmagovalec finala (edine tekme zadnjega kroga) ali null, če še ni znan.</summary>
    public static Guid? Champion(List<BracketMatch> bracket)
    {
        int lastRound = 1;
        int matches = bracket.Count(m => m.Round == 1);
        while (matches > 1) // v vsakem naslednjem krogu je pol manj tekem
        {
            matches /= 2;
            lastRound++;
        }

        BracketMatch? final = Find(bracket, lastRound, 1);
        if (final == null)
        {
            return null;
        }
        return final.WinnerTeamId;
    }

    private static BracketMatch? Find(List<BracketMatch> bracket, int round, int position)
    {
        return bracket.FirstOrDefault(m => m.Round == round && m.Position == position);
    }
}

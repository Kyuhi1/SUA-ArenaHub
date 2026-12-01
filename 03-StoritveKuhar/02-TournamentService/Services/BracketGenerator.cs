using TournamentService.Models;

namespace TournamentService.Services;

// Čista logika seedinga in bracketa (brez baze in HTTP) – enostavno za testiranje.
public static class BracketGenerator
{
    public const double DefaultRating = 1000;

    // ratings == null → naključni seeding (Rating Service ni dosegljiv)
    public static List<Registration> Seed(IEnumerable<Registration> registrations, Dictionary<string, double>? ratings)
    {
        var ordered = ratings is null
            ? registrations.OrderBy(_ => Random.Shared.Next())
            : registrations
                .OrderByDescending(r => ratings.GetValueOrDefault(r.TeamId, DefaultRating))
                .ThenBy(_ => Random.Shared.Next()); // enak rating → naključni vrstni red

        var seeded = ordered.ToList();
        for (var i = 0; i < seeded.Count; i++) seeded[i].Seed = i + 1;
        return seeded;
    }

    // 1. krog single elimination; najboljši seedi dobijo bye (nasprotnik null, takoj napredujejo).
    public static List<BracketMatch> FirstRound(Guid tournamentId, IReadOnlyList<string> seededTeamIds)
    {
        var size = 1;
        while (size < seededTeamIds.Count) size *= 2; // naslednja potenca 2

        // standardni vrstni red seedov: [1] → [1,2] → [1,4,2,3] → [1,8,4,5,2,7,3,6]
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
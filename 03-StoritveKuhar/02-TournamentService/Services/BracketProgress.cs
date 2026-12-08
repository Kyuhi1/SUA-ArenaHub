using Microsoft.EntityFrameworkCore;
using TournamentService.Clients;
using TournamentService.Data;
using TournamentService.Models;

namespace TournamentService.Services;

/// <summary>Napredovanje bracketa: nove tekme naslednjih krogov, tekme v Match Service in zaključek turnirja.</summary>
public class BracketProgress(TournamentDb db, MatchClient matchService, ILogger<BracketProgress> logger)
{
    /// <summary>
    /// Doda tekme krogov, ki so pripravljeni, in turnir zaključi (FINISHED), ko je znan zmagovalec finala.
    /// Nato tekme z dvema ekipama in brez MatchId ustvari v Match Service – tako se ob naslednjem klicu
    /// ponovijo tudi tekme, ki jih ob prejšnjem izpadu Match Service ni bilo mogoče ustvariti.
    /// </summary>
    public async Task Advance(Tournament tournament, CancellationToken ct)
    {
        var bracket = await db.BracketMatches.Where(m => m.TournamentId == tournament.Id).ToListAsync(ct);
        var next = BracketGenerator.NextMatches(tournament.Id, bracket);
        db.BracketMatches.AddRange(next);
        bracket.AddRange(next);

        var champion = BracketGenerator.Champion(bracket);
        if (champion is not null && tournament.Status == TournamentStatus.IN_PROGRESS)
        {
            tournament.Status = TournamentStatus.FINISHED;
            logger.LogInformation("Turnir {TournamentId} zaključen, zmagovalec {TeamId}", tournament.Id, champion);
        }
        await db.SaveChangesAsync(ct);

        foreach (var match in bracket.Where(m => m is { TeamAId: not null, TeamBId: not null, MatchId: null, WinnerTeamId: null }))
        {
            try
            {
                match.MatchId = await matchService.CreateMatch(new CreateMatchRequest(
                    tournament.Id, match.Round, tournament.Game, match.TeamAId!.Value, match.TeamBId!.Value), ct);
            }
            catch (ServiceUnavailableException e)
            {
                logger.LogWarning(e, "Match Service ni dosegljiv; tekme turnirja {TournamentId} niso ustvarjene", tournament.Id);
                break; // ostalih tekem ne poskušamo, storitev ni dosegljiva
            }
        }
        await db.SaveChangesAsync(ct);
    }
}

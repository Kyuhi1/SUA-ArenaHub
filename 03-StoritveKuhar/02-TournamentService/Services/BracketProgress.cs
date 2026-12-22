using Microsoft.EntityFrameworkCore;
using TournamentService.Clients;
using TournamentService.Data;
using TournamentService.Models;

namespace TournamentService.Services;

/// <summary>Napredovanje bracketa: nove tekme naslednjih krogov, tekme v Match Service in zaključek turnirja.</summary>
public class BracketProgress
{
    private readonly TournamentDb db;
    private readonly MatchClient matchService;
    private readonly ILogger<BracketProgress> logger;

    public BracketProgress(TournamentDb db, MatchClient matchService, ILogger<BracketProgress> logger)
    {
        this.db = db;
        this.matchService = matchService;
        this.logger = logger;
    }

    /// <summary>
    /// Doda tekme krogov, ki so pripravljeni, in turnir zaključi (FINISHED), ko je znan zmagovalec finala.
    /// Nato tekme z dvema ekipama in brez MatchId ustvari v Match Service – tako se ob naslednjem klicu
    /// ponovijo tudi tekme, ki jih ob prejšnjem izpadu Match Service ni bilo mogoče ustvariti.
    /// </summary>
    public async Task Advance(Tournament tournament)
    {
        List<BracketMatch> bracket = await db.BracketMatches.Where(m => m.TournamentId == tournament.Id).ToListAsync();
        List<BracketMatch> next = BracketGenerator.NextMatches(tournament.Id, bracket);
        db.BracketMatches.AddRange(next);
        bracket.AddRange(next);

        Guid? champion = BracketGenerator.Champion(bracket);
        if (champion != null)
        {
            tournament.Status = TournamentStatus.FINISHED;
            logger.LogInformation("Turnir {TournamentId} zaključen, zmagovalec {TeamId}", tournament.Id, champion);
        }
        await db.SaveChangesAsync();

        foreach (BracketMatch match in bracket)
        {
            if (match.TeamBId == null || match.MatchId != null)
            {
                continue; // bye ali že ustvarjena tekma
            }

            try
            {
                match.MatchId = await matchService.CreateMatch(new CreateMatchRequest(
                    tournament.Id, match.Round, tournament.Game, match.TeamAId!.Value, match.TeamBId.Value));
            }
            catch (ServiceUnavailableException e)
            {
                logger.LogWarning(e, "Match Service ni dosegljiv; tekme turnirja {TournamentId} niso ustvarjene", tournament.Id);
                break; // ostalih tekem ne poskušamo, storitev ni dosegljiva
            }
        }
        await db.SaveChangesAsync();
    }
}

using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TournamentService.Clients;
using TournamentService.Data;
using TournamentService.Dtos;
using TournamentService.Models;
using TournamentService.Services;

namespace TournamentService.Controllers;

/// <summary>Start turnirja (seeding prek Rating Service, tekme v Match Service) in pregled bracketa.</summary>
[ApiController]
[Route("v1/tournaments/{tournamentId:guid}")]
[Produces("application/json")]
public class BracketController(TournamentDb db, RatingClient ratings, MatchClient matchService, ILogger<BracketController> logger)
    : ApiControllerBase
{
    /// <summary>
    /// Začne turnir: razvrsti ekipe po ratingu (če Rating Service ni dosegljiv, naključno),
    /// ustvari 1. krog bracketa, turnir prestavi v IN_PROGRESS in tekme z dvema ekipama ustvari v Match Service
    /// (če Match Service ni dosegljiv, turnir vseeno začne, tekme pa ostanejo brez MatchId).
    /// </summary>
    [HttpPost("start")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<List<BracketMatchResponse>>> Start(Guid tournamentId, CancellationToken ct)
    {
        var tournament = await db.Tournaments.Include(t => t.Registrations)
            .FirstOrDefaultAsync(t => t.Id == tournamentId, ct);
        if (tournament is null) return TournamentNotFound(tournamentId);
        if (tournament.Status != TournamentStatus.REGISTRATION)
            return StateConflict("Začneš lahko samo turnir v stanju REGISTRATION.");
        if (tournament.Registrations.Count < tournament.MinTeams)
            return StateConflict($"Prijavljenih je {tournament.Registrations.Count} ekip, potrebnih je vsaj {tournament.MinTeams}.");

        // Načrtovana degradacija: brez ratingov turnir vseeno začne z naključnim seedingom.
        Dictionary<Guid, double>? teamRatings = null;
        try
        {
            teamRatings = await ratings.GetRatings(tournament.Game, tournament.Registrations.Select(r => r.TeamId), ct);
        }
        catch (ServiceUnavailableException e)
        {
            logger.LogWarning(e, "Rating Service ni dosegljiv; turnir {TournamentId} dobi naključni seeding", tournamentId);
        }

        var seeded = BracketGenerator.Seed(tournament.Registrations, teamRatings);
        var matches = BracketGenerator.FirstRound(tournament.Id, seeded.Select(r => r.TeamId).ToList());

        // Seedi, tekme in novo stanje se shranijo v eni transakciji.
        db.BracketMatches.AddRange(matches);
        tournament.Status = TournamentStatus.IN_PROGRESS;
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Turnir {TournamentId} začet: {Teams} ekip, seeding {Seeding}",
            tournamentId, seeded.Count, teamRatings is null ? "naključni" : "po ratingu");

        await CreateMatches(tournament, matches, ct);
        return matches.Select(m => m.ToResponse()).ToList();
    }

    /// <summary>
    /// Tekme z dvema ekipama ustvari v Match Service in shrani njihove ID-je (bye tekme ne potrebujejo tekme).
    /// Turnir je že začet, zato izpad Match Service ne razveljavi starta – tekme ostanejo brez MatchId.
    /// </summary>
    private async Task CreateMatches(Tournament tournament, List<BracketMatch> matches, CancellationToken ct)
    {
        foreach (var match in matches.Where(m => m.TeamAId is not null && m.TeamBId is not null))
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

    /// <summary>Tekme bracketa po krogih in mestih; prazen seznam, dokler turnir ni začet.</summary>
    [HttpGet("bracket")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<List<BracketMatchResponse>>> GetBracket(Guid tournamentId)
    {
        if (!await db.Tournaments.AnyAsync(t => t.Id == tournamentId)) return TournamentNotFound(tournamentId);

        var matches = await db.BracketMatches.AsNoTracking()
            .Where(m => m.TournamentId == tournamentId)
            .OrderBy(m => m.Round).ThenBy(m => m.Position)
            .ToListAsync();
        return matches.Select(m => m.ToResponse()).ToList();
    }
}

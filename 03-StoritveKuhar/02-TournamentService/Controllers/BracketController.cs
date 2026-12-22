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
public class BracketController : ApiControllerBase
{
    private readonly TournamentDb db;
    private readonly RatingClient ratings;
    private readonly BracketProgress progress;
    private readonly ILogger<BracketController> logger;

    public BracketController(TournamentDb db, RatingClient ratings, BracketProgress progress, ILogger<BracketController> logger)
    {
        this.db = db;
        this.ratings = ratings;
        this.progress = progress;
        this.logger = logger;
    }

    /// <summary>
    /// Začne turnir: razvrsti ekipe po ratingu (če Rating Service ni dosegljiv, naključno),
    /// ustvari 1. krog bracketa, turnir prestavi v IN_PROGRESS in tekme z dvema ekipama ustvari v Match Service
    /// (če Match Service ni dosegljiv, turnir vseeno začne, tekme pa ostanejo brez MatchId; ustvari jih ponovni klic).
    /// </summary>
    [HttpPost("start")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<List<BracketMatchResponse>>> Start(Guid tournamentId)
    {
        var tournament = await db.Tournaments.Include(t => t.Registrations)
            .FirstOrDefaultAsync(t => t.Id == tournamentId);
        if (tournament == null) return TournamentNotFound(tournamentId);

        // Turnir že teče, a tekme zaradi izpada Match Service še niso ustvarjene: poskusi znova.
        bool missingMatches = await db.BracketMatches
            .AnyAsync(m => m.TournamentId == tournamentId && m.TeamBId != null && m.MatchId == null);
        if (missingMatches)
        {
            await progress.Advance(tournament);
            return await GetBracket(tournamentId);
        }

        if (tournament.Status != TournamentStatus.REGISTRATION)
            return StateConflict("Začneš lahko samo turnir v stanju REGISTRATION.");
        if (tournament.Registrations.Count < tournament.MinTeams)
            return StateConflict($"Prijavljenih je {tournament.Registrations.Count} ekip, potrebnih je vsaj {tournament.MinTeams}.");

        // Načrtovana degradacija: brez ratingov turnir vseeno začne z naključnim seedingom.
        Dictionary<Guid, double>? teamRatings = null;
        try
        {
            List<Guid> teamIds = tournament.Registrations.Select(r => r.TeamId).ToList();
            teamRatings = await ratings.GetRatings(tournament.Game, teamIds);
        }
        catch (ServiceUnavailableException e)
        {
            logger.LogWarning(e, "Rating Service ni dosegljiv; turnir {TournamentId} dobi naključni seeding", tournamentId);
        }

        var seeded = BracketGenerator.Seed(tournament.Registrations, teamRatings);
        var matches = BracketGenerator.FirstRound(tournament.Id, seeded);

        // Seedi, tekme in novo stanje se shranijo v eni transakciji.
        db.BracketMatches.AddRange(matches);
        tournament.Status = TournamentStatus.IN_PROGRESS;
        await db.SaveChangesAsync();

        logger.LogInformation("Turnir {TournamentId} začet: {Teams} ekip, seeding {Seeding}",
            tournamentId, seeded.Count, teamRatings == null ? "naključni" : "po ratingu");

        await progress.Advance(tournament); // tekme v Match Service (in 2. krog, če ga bye-i že določijo)
        return matches.Select(m => m.ToResponse()).ToList();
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

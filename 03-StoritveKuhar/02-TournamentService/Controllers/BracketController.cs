using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TournamentService.Clients;
using TournamentService.Data;
using TournamentService.Dtos;
using TournamentService.Models;
using TournamentService.Services;

namespace TournamentService.Controllers;

[ApiController]
[Route("v1/tournaments/{tournamentId:guid}")]
[Produces("application/json")]
public class BracketController(TournamentDb db, RatingClient ratings, ILogger<BracketController> logger)
    : ApiControllerBase
{
    [HttpPost("start")]
    [EndpointSummary("Začni turnir: seeding po ratingu (ob izpadu Rating Service naključno) in 1. krog bracketa")]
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

        Dictionary<string, double>? teamRatings = null;
        try
        {
            teamRatings = await ratings.GetRatings(tournament.Game, tournament.Registrations.Select(r => r.TeamId), ct);
        }
        catch (ServiceUnavailableException e)
        {
            // načrtovana degradacija: turnir vseeno začne
            logger.LogWarning(e, "Rating Service ni dosegljiv; turnir {TournamentId} dobi naključni seeding", tournamentId);
        }

        var seeded = BracketGenerator.Seed(tournament.Registrations, teamRatings);
        var matches = BracketGenerator.FirstRound(tournament.Id, seeded.Select(r => r.TeamId).ToList());

        db.BracketMatches.AddRange(matches);
        tournament.Status = TournamentStatus.IN_PROGRESS;
        await db.SaveChangesAsync(ct); // seedi, tekme in stanje v eni transakciji

        logger.LogInformation("Turnir {TournamentId} začet: {Teams} ekip, seeding {Seeding}",
            tournamentId, seeded.Count, teamRatings is null ? "naključni" : "po ratingu");
        return matches.Select(m => m.ToResponse()).ToList();
    }

    [HttpGet("bracket")]
    [EndpointSummary("Tekme bracketa (prazno, dokler turnir ni začet)")]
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
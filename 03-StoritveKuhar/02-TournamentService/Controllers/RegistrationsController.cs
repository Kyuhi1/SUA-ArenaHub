using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TournamentService.Clients;
using TournamentService.Data;
using TournamentService.Dtos;
using TournamentService.Models;

namespace TournamentService.Controllers;

/// <summary>Prijave ekip na turnir; ekipo ob prijavi preveri Team Service.</summary>
[ApiController]
[Route("v1/tournaments/{tournamentId:guid}/registrations")]
[Produces("application/json")]
public class RegistrationsController : ApiControllerBase
{
    private readonly TournamentDb db;
    private readonly TeamClient teams;
    private readonly ILogger<RegistrationsController> logger;

    public RegistrationsController(TournamentDb db, TeamClient teams, ILogger<RegistrationsController> logger)
    {
        this.db = db;
        this.teams = teams;
        this.logger = logger;
    }

    /// <summary>Prijavljene ekipe turnirja v vrstnem redu prijave.</summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<List<RegistrationResponse>>> GetAll(Guid tournamentId)
    {
        if (!await db.Tournaments.AnyAsync(t => t.Id == tournamentId)) return TournamentNotFound(tournamentId);

        var registrations = await db.Registrations.AsNoTracking()
            .Where(r => r.TournamentId == tournamentId)
            .OrderBy(r => r.RegisteredAt)
            .ToListAsync();
        return registrations.Select(r => r.ToResponse()).ToList();
    }

    /// <summary>
    /// Prijavi ekipo (UUID) na turnir v stanju REGISTRATION. Ekipa mora obstajati in igrati isto igro (Team Service);
    /// če Team Service ni dosegljiv, vrne 503.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<RegistrationResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<RegistrationResponse>> Register(Guid tournamentId, RegisterTeamRequest request)
    {
        var tournament = await db.Tournaments.Include(t => t.Registrations)
            .FirstOrDefaultAsync(t => t.Id == tournamentId);
        if (tournament == null) return TournamentNotFound(tournamentId);

        // Najprej lokalna pravila, da Team Service ne kličemo po nepotrebnem.
        if (tournament.Status != TournamentStatus.REGISTRATION)
            return StateConflict("Prijave so mogoče samo v stanju REGISTRATION.");
        if (tournament.RegistrationDeadline <= DateTimeOffset.UtcNow)
            return StateConflict("Rok prijave je potekel.");
        if (tournament.Registrations.Any(r => r.TeamId == request.TeamId))
            return StateConflict($"Ekipa {request.TeamId} je že prijavljena.");
        if (tournament.Registrations.Count >= tournament.MaxTeams)
            return StateConflict("Turnir je poln.");

        TeamRoster? team;
        try
        {
            team = await teams.GetRoster(request.TeamId);
        }
        catch (UnauthorizedAccessException)
        {
            return Problem(statusCode: StatusCodes.Status401Unauthorized,
                title: "Prijava je potrebna", detail: "Za prijavo ekipe na turnir se moraš prijaviti.");
        }
        catch (ServiceUnavailableException e)
        {
            logger.LogWarning(e, "Team Service ni dosegljiv pri prijavi ekipe {TeamId}", request.TeamId);
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Team Service ni dosegljiv", detail: "Prijava trenutno ni mogoča, poskusi znova kasneje.");
        }

        if (team == null)
            return Unprocessable($"Ekipa {request.TeamId} ne obstaja.");
        if (Games.Normalize(team.Game) != tournament.Game)
            return Unprocessable($"Ekipa igra {Games.Normalize(team.Game)}, turnir pa {tournament.Game}.");

        var registration = new Registration { TournamentId = tournamentId, TeamId = request.TeamId };
        db.Registrations.Add(registration);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAll), new { tournamentId }, registration.ToResponse());
    }

    /// <summary>Odjavi ekipo s turnirja; dovoljeno samo v stanju REGISTRATION.</summary>
    [HttpDelete("{teamId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Unregister(Guid tournamentId, Guid teamId)
    {
        var tournament = await db.Tournaments.FindAsync(tournamentId);
        if (tournament == null) return TournamentNotFound(tournamentId);
        if (tournament.Status != TournamentStatus.REGISTRATION)
            return StateConflict("Odjava je mogoča samo v stanju REGISTRATION.");

        var registration = await db.Registrations.FindAsync(tournamentId, teamId);
        if (registration == null)
            return Problem(statusCode: StatusCodes.Status404NotFound,
                title: "Prijava ne obstaja", detail: $"Ekipa {teamId} ni prijavljena na ta turnir.");

        db.Registrations.Remove(registration);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

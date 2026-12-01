using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TournamentService.Clients;
using TournamentService.Data;
using TournamentService.Dtos;
using TournamentService.Models;

namespace TournamentService.Controllers;

[ApiController]
[Route("v1/tournaments/{tournamentId:guid}/registrations")]
[Produces("application/json")]
public class RegistrationsController(TournamentDb db, TeamClient teams, ILogger<RegistrationsController> logger)
    : ApiControllerBase
{
    [HttpGet]
    [EndpointSummary("Prijavljene ekipe turnirja")]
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

    [HttpPost]
    [EndpointSummary("Prijavi ekipo (preveri jo pri Team Service)")]
    [ProducesResponseType<RegistrationResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<RegistrationResponse>> Register(
        Guid tournamentId, RegisterTeamRequest request, CancellationToken ct)
    {
        var tournament = await db.Tournaments.Include(t => t.Registrations)
            .FirstOrDefaultAsync(t => t.Id == tournamentId, ct);
        if (tournament is null) return TournamentNotFound(tournamentId);

        // najprej lokalna pravila – brez nepotrebnega klica druge storitve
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
            team = await teams.GetRoster(request.TeamId, ct);
        }
        catch (ServiceUnavailableException e)
        {
            logger.LogWarning(e, "Team Service ni dosegljiv pri prijavi ekipe {TeamId}", request.TeamId);
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Team Service ni dosegljiv", detail: "Prijava trenutno ni mogoča, poskusi znova kasneje.");
        }

        if (team is null)
            return Unprocessable($"Ekipa {request.TeamId} ne obstaja.");
        if (!string.Equals(team.Game, tournament.Game, StringComparison.OrdinalIgnoreCase))
            return Unprocessable($"Ekipa igra {team.Game}, turnir pa {tournament.Game}.");

        var registration = new Registration { TournamentId = tournamentId, TeamId = request.TeamId, TeamName = team.Name };
        db.Registrations.Add(registration);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetAll), new { tournamentId }, registration.ToResponse());
    }

    [HttpDelete("{teamId}")]
    [EndpointSummary("Odjavi ekipo (samo v stanju REGISTRATION)")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Unregister(Guid tournamentId, string teamId)
    {
        var tournament = await db.Tournaments.FindAsync(tournamentId);
        if (tournament is null) return TournamentNotFound(tournamentId);
        if (tournament.Status != TournamentStatus.REGISTRATION)
            return StateConflict("Odjava je mogoča samo v stanju REGISTRATION.");

        var registration = await db.Registrations.FindAsync(tournamentId, teamId);
        if (registration is null)
            return Problem(statusCode: StatusCodes.Status404NotFound,
                title: "Prijava ne obstaja", detail: $"Ekipa {teamId} ni prijavljena na ta turnir.");

        db.Registrations.Remove(registration);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
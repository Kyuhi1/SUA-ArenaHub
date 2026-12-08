using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TournamentService.Data;
using TournamentService.Dtos;
using TournamentService.Models;

namespace TournamentService.Controllers;

/// <summary>Turnirji: pregled, ustvarjanje, urejanje, prehodi stanj in brisanje.</summary>
[ApiController]
[Route("v1/tournaments")]
[Produces("application/json")]
public class TournamentsController(TournamentDb db) : ApiControllerBase
{
    // Dovoljeni ročni prehodi stanj; IN_PROGRESS nastavi start, FINISHED dogodek MatchCompleted.
    private static readonly Dictionary<TournamentStatus, TournamentStatus[]> AllowedTransitions = new()
    {
        [TournamentStatus.DRAFT] = [TournamentStatus.REGISTRATION, TournamentStatus.CANCELLED],
        [TournamentStatus.REGISTRATION] = [TournamentStatus.CANCELLED],
    };

    /// <summary>Seznam turnirjev, po želji filtriran po stanju in igri (najnovejši prvi).</summary>
    [HttpGet]
    public async Task<List<TournamentResponse>> GetAll(TournamentStatus? status, string? game)
    {
        var query = db.Tournaments.AsNoTracking();
        if (status is not null) query = query.Where(t => t.Status == status);
        if (game is not null) query = query.Where(t => t.Game == Games.Normalize(game));

        var tournaments = await query.OrderByDescending(t => t.CreatedAt).ToListAsync();
        return tournaments.Select(t => t.ToResponse()).ToList();
    }

    /// <summary>Podrobnosti turnirja.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TournamentResponse>> GetById(Guid id)
    {
        var tournament = await db.Tournaments.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id);
        if (tournament is null) return TournamentNotFound(id);
        return tournament.ToResponse();
    }

    /// <summary>Ustvari turnir v stanju DRAFT.</summary>
    [HttpPost]
    [ProducesResponseType<TournamentResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TournamentResponse>> Create(TournamentRequest request)
    {
        var tournament = new Tournament { Name = request.Name, Game = request.Game };
        request.ApplyTo(tournament);

        db.Tournaments.Add(tournament);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = tournament.Id }, tournament.ToResponse());
    }

    /// <summary>Uredi podatke turnirja; dovoljeno samo v stanju DRAFT.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TournamentResponse>> Update(Guid id, TournamentRequest request)
    {
        var tournament = await db.Tournaments.FindAsync(id);
        if (tournament is null) return TournamentNotFound(id);
        if (tournament.Status != TournamentStatus.DRAFT)
            return StateConflict("Turnir lahko urejaš samo v stanju DRAFT.");

        request.ApplyTo(tournament);
        await db.SaveChangesAsync();
        return tournament.ToResponse();
    }

    /// <summary>Spremeni stanje turnirja: DRAFT → REGISTRATION ali DRAFT/REGISTRATION → CANCELLED.</summary>
    [HttpPut("{id:guid}/status")]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TournamentResponse>> ChangeStatus(Guid id, ChangeStatusRequest request)
    {
        var tournament = await db.Tournaments.FindAsync(id);
        if (tournament is null) return TournamentNotFound(id);

        if (!AllowedTransitions.TryGetValue(tournament.Status, out var allowed) || !allowed.Contains(request.Status))
            return StateConflict($"Prehod {tournament.Status} → {request.Status} ni dovoljen.");
        if (request.Status == TournamentStatus.REGISTRATION && tournament.RegistrationDeadline <= DateTimeOffset.UtcNow)
            return StateConflict("Rok prijave je že potekel; najprej ga podaljšaj.");

        tournament.Status = request.Status;
        await db.SaveChangesAsync();
        return tournament.ToResponse();
    }

    /// <summary>Izbriše turnir skupaj s prijavami in tekmami; dovoljeno v stanju DRAFT ali CANCELLED.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var tournament = await db.Tournaments.FindAsync(id);
        if (tournament is null) return TournamentNotFound(id);
        if (tournament.Status is not (TournamentStatus.DRAFT or TournamentStatus.CANCELLED))
            return StateConflict("Izbrišeš lahko samo turnir v stanju DRAFT ali CANCELLED.");

        db.Tournaments.Remove(tournament); // prijave in tekme izbriše baza (ON DELETE CASCADE)
        await db.SaveChangesAsync();
        return NoContent();
    }
}

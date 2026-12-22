using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TournamentService.Data;
using TournamentService.Services;

namespace TournamentService.Controllers;

/// <summary>Del dogodka MatchCompleted iz Match Service (snake_case), ki ga Tournament potrebuje.</summary>
public record MatchCompletedEvent(
    [property: JsonPropertyName("match_id")] Guid MatchId,
    [property: JsonPropertyName("winner_team_id")] Guid? WinnerTeamId);

/// <summary>Dogodki drugih storitev (Match Service jih pošilja na naslove iz MATCH_COMPLETED_SUBSCRIBERS).</summary>
[ApiController]
[Route("v1/events")]
public class EventsController : ControllerBase
{
    private readonly TournamentDb db;
    private readonly BracketProgress progress;
    private readonly ILogger<EventsController> logger;

    public EventsController(TournamentDb db, BracketProgress progress, ILogger<EventsController> logger)
    {
        this.db = db;
        this.progress = progress;
        this.logger = logger;
    }

    /// <summary>
    /// Končana tekma: zmagovalec se zapiše v bracket, zmagovalci napredujejo v naslednji krog,
    /// po finalu je turnir FINISHED. Tekma, ki ni del bracketa, in ponovljen dogodek se prezreta (idempotentno).
    /// </summary>
    [HttpPost("match-completed")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MatchCompleted(MatchCompletedEvent e)
    {
        var match = await db.BracketMatches.FirstOrDefaultAsync(m => m.MatchId == e.MatchId);
        if (match == null || match.WinnerTeamId != null || e.WinnerTeamId == null) return NoContent();
        if (e.WinnerTeamId != match.TeamAId && e.WinnerTeamId != match.TeamBId)
        {
            logger.LogWarning("MatchCompleted {MatchId}: zmagovalec {TeamId} ne igra v tej tekmi", e.MatchId, e.WinnerTeamId);
            return NoContent();
        }

        match.WinnerTeamId = e.WinnerTeamId;
        var tournament = await db.Tournaments.FirstAsync(t => t.Id == match.TournamentId);
        await progress.Advance(tournament); // shrani zmagovalca, nove tekme in stanje turnirja
        return NoContent();
    }
}

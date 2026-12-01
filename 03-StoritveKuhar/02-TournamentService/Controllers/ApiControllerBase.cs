using Microsoft.AspNetCore.Mvc;

namespace TournamentService.Controllers;

// Enotni odgovori za napake (ProblemDetails) v vseh controllerjih.
public abstract class ApiControllerBase : ControllerBase
{
    protected ObjectResult TournamentNotFound(Guid id) =>
        Problem(statusCode: StatusCodes.Status404NotFound, title: "Turnir ne obstaja", detail: $"Turnir {id} ne obstaja.");

    protected ObjectResult StateConflict(string detail) =>
        Problem(statusCode: StatusCodes.Status409Conflict, title: "Neveljavno stanje turnirja", detail: detail);

    protected ObjectResult Unprocessable(string detail) =>
        Problem(statusCode: StatusCodes.Status422UnprocessableEntity, title: "Zahteve ni mogoče izvesti", detail: detail);
}
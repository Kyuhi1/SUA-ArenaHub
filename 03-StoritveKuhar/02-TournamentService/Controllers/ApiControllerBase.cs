using Microsoft.AspNetCore.Mvc;

namespace TournamentService.Controllers;

/// <summary>Skupna osnova controllerjev: enotni odgovori za napake v obliki ProblemDetails.</summary>
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>404 – turnir s podanim id ne obstaja.</summary>
    protected ObjectResult TournamentNotFound(Guid id) =>
        Problem(statusCode: StatusCodes.Status404NotFound, title: "Turnir ne obstaja", detail: $"Turnir {id} ne obstaja.");

    /// <summary>409 – zahteva je pravilna, a je trenutno stanje turnirja ne dovoli.</summary>
    protected ObjectResult StateConflict(string detail) =>
        Problem(statusCode: StatusCodes.Status409Conflict, title: "Neveljavno stanje turnirja", detail: detail);

    /// <summary>422 – zahteve ni mogoče izvesti zaradi vsebine (npr. ekipa ne obstaja ali igra drugo igro).</summary>
    protected ObjectResult Unprocessable(string detail) =>
        Problem(statusCode: StatusCodes.Status422UnprocessableEntity, title: "Zahteve ni mogoče izvesti", detail: detail);
}

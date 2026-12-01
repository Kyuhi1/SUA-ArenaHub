namespace TournamentService.Clients;

/// <summary>
/// Storitev drugega člana ni dosegljiva: ni povezave, časovna omejitev, odgovor 5xx ali neveljaven JSON.
/// Kaj izpad pomeni (503 ali rezervna pot), odloči controller.
/// </summary>
public class ServiceUnavailableException(string service, Exception inner)
    : Exception($"{service} ni dosegljiv.", inner);

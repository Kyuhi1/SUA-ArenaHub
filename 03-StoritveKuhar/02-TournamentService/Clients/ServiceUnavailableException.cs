namespace TournamentService.Clients;

/// <summary>
/// Storitev drugega člana ni dosegljiva: ni povezave, časovna omejitev, odgovor 5xx ali neveljaven JSON.
/// Kaj izpad pomeni (503 ali rezervna pot), odloči controller.
/// </summary>
public class ServiceUnavailableException : Exception
{
    public ServiceUnavailableException(string service, Exception inner) : base(service + " ni dosegljiv.", inner)
    {
    }
}

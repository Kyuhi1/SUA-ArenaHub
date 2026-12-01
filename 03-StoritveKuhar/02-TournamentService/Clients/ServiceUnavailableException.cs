namespace TournamentService.Clients;

// Odvisna storitev ni dosegljiva (ni povezave, timeout, 5xx ali neveljaven odgovor).
public class ServiceUnavailableException(string service, Exception inner)
    : Exception($"{service} ni dosegljiv.", inner);
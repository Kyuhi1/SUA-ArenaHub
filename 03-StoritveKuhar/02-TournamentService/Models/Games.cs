namespace TournamentService.Models;

/// <summary>Skupni zapis imen iger v vseh storitvah ArenaHub.</summary>
public static class Games
{
    /// <summary>Velike črke in en presledek med besedami, npr. "League of  legends" → "LEAGUE OF LEGENDS".</summary>
    public static string Normalize(string game)
    {
        string[] words = game.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return string.Join(' ', words).ToUpperInvariant();
    }
}

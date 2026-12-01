using System.Text.Json.Serialization;

namespace TournamentService.Models;

// Imena v UPPER_SNAKE_CASE: enaka v JSON, query parametrih (?status=IN_PROGRESS) in bazi,
// skladno z dokumentacijo ekipe (Java/Python storitve uporabljajo enak zapis).
[JsonConverter(typeof(JsonStringEnumConverter<TournamentStatus>))]
public enum TournamentStatus
{
    DRAFT,
    REGISTRATION,
    IN_PROGRESS,
    FINISHED,
    CANCELLED
}
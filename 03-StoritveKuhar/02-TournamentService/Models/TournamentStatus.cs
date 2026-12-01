using System.Text.Json.Serialization;

namespace TournamentService.Models;

/// <summary>
/// Stanje turnirja. Imena so v UPPER_SNAKE_CASE, ker se enako zapišejo v JSON, query parametrih
/// (?status=IN_PROGRESS) in bazi – skladno z dogovorom ekipe.
/// </summary>
[JsonConverter(typeof(JsonStringEnumConverter<TournamentStatus>))]
public enum TournamentStatus
{
    DRAFT,
    REGISTRATION,
    IN_PROGRESS,
    FINISHED,
    CANCELLED
}

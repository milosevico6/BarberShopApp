namespace BarberBook.Api.Common;

/// <summary>
/// Pretvaranje između lokalnog vremena salona i UTC-a. U bazi i API-ju je sve UTC;
/// radno vreme i datumi (neradni dani, ?date=) su u zoni salona.
/// </summary>
public static class SalonTime
{
    private const string FallbackZoneId = "Europe/Belgrade";

    public static TimeZoneInfo GetZone(string id)
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(id);
        }
        catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById(FallbackZoneId);
        }
    }

    /// <summary>Lokalno vreme salona → UTC. Vraća null za vreme koje ne postoji (prolećno pomeranje sata).</summary>
    public static DateTime? ToUtc(TimeZoneInfo zone, DateOnly date, TimeOnly time)
    {
        var local = date.ToDateTime(time, DateTimeKind.Unspecified);
        return zone.IsInvalidTime(local) ? null : TimeZoneInfo.ConvertTimeToUtc(local, zone);
    }

    /// <summary>Ponoć (početak lokalnog dana) u UTC-u.</summary>
    public static DateTime StartOfDayUtc(TimeZoneInfo zone, DateOnly date) =>
        ToUtc(zone, date, TimeOnly.MinValue)
        ?? TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(new TimeOnly(1, 0), DateTimeKind.Unspecified), zone);

    public static DateTime ToLocal(TimeZoneInfo zone, DateTime utc) =>
        TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), zone);

    public static DateOnly LocalDate(TimeZoneInfo zone, DateTime utc) =>
        DateOnly.FromDateTime(ToLocal(zone, utc));

    /// <summary>Vreme iz zahteva tretiramo kao UTC (API ugovor: ISO 8601 sa "Z").</summary>
    public static DateTime AsUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc),
    };
}

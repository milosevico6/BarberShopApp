using BarberBook.Api.Common;

namespace BarberBook.Api.Domain;

/// <summary>Zauzet interval u UTC-u (termin ili odsustvo).</summary>
public readonly record struct BusyInterval(DateTime Start, DateTime End);

/// <summary>Radno vreme za jedan dan, lokalno vreme salona.</summary>
public readonly record struct DayWindow(TimeOnly Start, TimeOnly End);

/// <summary>
/// Računa slobodne slotove jednog frizera za jedan dan (PROJECT_CONTEXT.md, sekcija 5, tačka 4).
/// Čista funkcija bez baze — lako se testira.
/// </summary>
public static class SlotCalculator
{
    /// <param name="date">Lokalni datum salona.</param>
    /// <param name="salonHours">null = salon ne radi tog dana.</param>
    /// <param name="barberHours">null = frizer ne radi tog dana.</param>
    /// <param name="busy">Termini (Pending/Confirmed) i odsustva frizera, u UTC-u.</param>
    /// <param name="earliestStartUtc">Najraniji dozvoljeni početak (sada + MinBookingNoticeMinutes).</param>
    /// <returns>Počeci slobodnih slotova u UTC-u, rastuće.</returns>
    public static List<DateTime> GetFreeSlots(
        DateOnly date,
        DayWindow? salonHours,
        DayWindow? barberHours,
        IReadOnlyCollection<BusyInterval> busy,
        int durationMinutes,
        int slotIntervalMinutes,
        DateTime earliestStartUtc,
        TimeZoneInfo zone)
    {
        var slots = new List<DateTime>();
        if (salonHours is not { } salon || barberHours is not { } barber)
            return slots;
        if (durationMinutes <= 0 || slotIntervalMinutes <= 0)
            return slots;

        // Presek radnog vremena salona i frizera, u minutima od ponoći.
        var from = Math.Max(MinutesOf(salon.Start), MinutesOf(barber.Start));
        var to = Math.Min(MinutesOf(salon.End), MinutesOf(barber.End));

        // Prvi početak poravnat na mrežu slotova (:00, :15, :30, :45 za interval 15).
        var first = (from + slotIntervalMinutes - 1) / slotIntervalMinutes * slotIntervalMinutes;

        for (var minute = first; minute + durationMinutes <= to; minute += slotIntervalMinutes)
        {
            var startUtc = SalonTime.ToUtc(zone, date, new TimeOnly(minute / 60, minute % 60));
            if (startUtc is not { } start)
                continue; // vreme ne postoji (pomeranje sata)

            if (start < earliestStartUtc)
                continue;

            var end = start.AddMinutes(durationMinutes);
            if (busy.Any(b => b.Start < end && start < b.End))
                continue;

            slots.Add(start);
        }

        return slots;
    }

    private static int MinutesOf(TimeOnly time) => time.Hour * 60 + time.Minute;
}

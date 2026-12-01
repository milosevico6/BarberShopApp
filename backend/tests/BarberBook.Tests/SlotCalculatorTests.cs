using BarberBook.Api.Domain;

namespace BarberBook.Tests;

public class SlotCalculatorTests
{
    private static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById("Europe/Belgrade");

    // 20. 10. 2026. je utorak, letnje računanje vremena (UTC+2): 09:00 lokalno = 07:00 UTC.
    private static readonly DateOnly Date = new(2026, 10, 20);
    private static readonly DayWindow SalonHours = new(new TimeOnly(9, 0), new TimeOnly(20, 0));
    private static readonly DayWindow BarberHours = new(new TimeOnly(9, 0), new TimeOnly(17, 0));
    private static readonly DateTime LongAgo = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    private static DateTime Utc(int hour, int minute) => new(2026, 10, 20, hour, minute, 0, DateTimeKind.Utc);

    private static List<DateTime> Slots(
        DayWindow? salon, DayWindow? barber, IReadOnlyCollection<BusyInterval>? busy = null,
        int duration = 30, int interval = 15, DateTime? earliest = null, DateOnly? date = null) =>
        SlotCalculator.GetFreeSlots(date ?? Date, salon, barber, busy ?? Array.Empty<BusyInterval>(), duration, interval, earliest ?? LongAgo, Zone);

    [Fact]
    public void Slots_start_on_the_grid_and_fit_inside_working_hours()
    {
        var slots = Slots(SalonHours, BarberHours);

        Assert.Equal(Utc(7, 0), slots[0]);          // 09:00 lokalno
        Assert.Equal(Utc(14, 30), slots[^1]);       // 16:30 lokalno — poslednji koji staje do 17:00
        Assert.Equal(31, slots.Count);              // 09:00 … 16:30 na 15 min
        Assert.All(slots, s => Assert.Equal(DateTimeKind.Utc, s.Kind));
    }

    [Fact]
    public void Uses_the_intersection_of_salon_and_barber_hours()
    {
        var late = new DayWindow(new TimeOnly(12, 0), new TimeOnly(22, 0));

        var slots = Slots(SalonHours, late);

        Assert.Equal(Utc(10, 0), slots[0]);         // 12:00 lokalno (frizer počinje kasnije)
        Assert.Equal(Utc(17, 30), slots[^1]);       // 19:30 lokalno (salon zatvara u 20:00)
    }

    [Fact]
    public void No_slots_when_salon_or_barber_is_not_working()
    {
        Assert.Empty(Slots(null, BarberHours));
        Assert.Empty(Slots(SalonHours, null));
    }

    [Fact]
    public void Busy_intervals_remove_every_overlapping_slot()
    {
        // Termin 10:00–10:30 lokalno (08:00–08:30 UTC).
        var busy = new[] { new BusyInterval(Utc(8, 0), Utc(8, 30)) };

        var slots = Slots(SalonHours, BarberHours, busy);

        Assert.Contains(Utc(7, 30), slots);         // 09:30–10:00 se samo dodiruje → slobodno
        Assert.DoesNotContain(Utc(7, 45), slots);   // 09:45–10:15 se preklapa
        Assert.DoesNotContain(Utc(8, 0), slots);
        Assert.DoesNotContain(Utc(8, 15), slots);
        Assert.Contains(Utc(8, 30), slots);         // 10:30 je ponovo slobodno
    }

    [Fact]
    public void Slots_before_the_minimum_notice_are_skipped()
    {
        var slots = Slots(SalonHours, BarberHours, earliest: Utc(9, 10));

        Assert.Equal(Utc(9, 15), slots[0]);
    }

    [Fact]
    public void Start_is_aligned_to_the_slot_interval()
    {
        var odd = new DayWindow(new TimeOnly(9, 10), new TimeOnly(10, 0));

        var slots = Slots(SalonHours, odd);

        Assert.Equal(new[] { Utc(7, 15), Utc(7, 30) }, slots); // 09:15 i 09:30
    }

    [Fact]
    public void Long_service_must_fit_before_closing()
    {
        var shortDay = new DayWindow(new TimeOnly(9, 0), new TimeOnly(10, 0));

        Assert.Equal(new[] { Utc(7, 0), Utc(7, 15) }, Slots(SalonHours, shortDay, duration: 45));
        Assert.Empty(Slots(SalonHours, shortDay, duration: 90));
    }

    [Fact]
    public void Winter_time_uses_the_winter_offset()
    {
        // 10. 11. 2026. je zimsko računanje (UTC+1): 09:00 lokalno = 08:00 UTC.
        var slots = Slots(SalonHours, BarberHours, date: new DateOnly(2026, 11, 10));

        Assert.Equal(new DateTime(2026, 11, 10, 8, 0, 0, DateTimeKind.Utc), slots[0]);
    }
}

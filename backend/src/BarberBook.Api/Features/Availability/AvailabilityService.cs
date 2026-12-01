using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Availability;

public sealed record AvailableSlot(DateTime StartsAt, List<Guid> BarberIds);

public sealed record AvailabilityResult(
    Salon Salon,
    Service Service,
    TimeZoneInfo Zone,
    Dictionary<DateOnly, List<AvailableSlot>> Days);

/// <summary>
/// Jedino mesto koje odlučuje da li je slot slobodan. Koriste ga i pregled dostupnosti
/// i kreiranje termina, pa važe ista pravila.
/// </summary>
public sealed class AvailabilityService(AppDbContext db, TimeProvider time)
{
    public async Task<Salon> LoadSalonAsync(CancellationToken ct) =>
        await db.Salons
            .AsNoTracking()
            .AsSplitQuery()
            .Include(s => s.Settings)
            .Include(s => s.WorkingHours)
            .Include(s => s.ClosedDays)
            .FirstOrDefaultAsync(ct)
        ?? throw AppException.NotFound("Salon još nije podešen.");

    /// <param name="from">Lokalni datum salona (uključivo).</param>
    /// <param name="to">Lokalni datum salona (uključivo).</param>
    /// <param name="barberId">null = svi frizeri koji rade uslugu.</param>
    /// <param name="ignoreNotice">Admin može da zakaže i bez najkraćeg roka najave.</param>
    public async Task<AvailabilityResult> GetSlotsAsync(
        Guid serviceId, DateOnly from, DateOnly to, Guid? barberId, bool ignoreNotice, CancellationToken ct)
    {
        var salon = await LoadSalonAsync(ct);
        var service = await db.Services.AsNoTracking().FirstOrDefaultAsync(s => s.Id == serviceId && s.IsActive, ct)
            ?? throw AppException.NotFound("Izabrana usluga ne postoji ili više nije u ponudi.");

        var zone = SalonTime.GetZone(salon.TimeZone);
        var settings = salon.Settings;
        var days = new Dictionary<DateOnly, List<AvailableSlot>>();
        var result = new AvailabilityResult(salon, service, zone, days);

        var now = time.GetUtcNow().UtcDateTime;
        var today = SalonTime.LocalDate(zone, now);
        var lastBookable = today.AddDays(settings.MaxBookingDaysAhead);

        if (from < today) from = today;
        if (to > lastBookable) to = lastBookable;
        if (from > to)
            return result;

        var barbers = await db.Barbers
            .AsNoTracking()
            .Include(b => b.WorkingHours)
            .Where(b => b.IsActive && b.User.IsActive)
            .Where(b => b.Services.Any(s => s.ServiceId == serviceId))
            .Where(b => barberId == null || b.Id == barberId)
            .ToListAsync(ct);

        if (barbers.Count == 0)
            return result;

        var barberIds = barbers.Select(b => b.Id).ToList();
        var rangeStart = SalonTime.StartOfDayUtc(zone, from);
        var rangeEnd = SalonTime.StartOfDayUtc(zone, to.AddDays(1));

        var appointments = await db.Appointments
            .AsNoTracking()
            .Where(a => barberIds.Contains(a.BarberId))
            .Where(a => a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed)
            .Where(a => a.StartsAt < rangeEnd && a.EndsAt > rangeStart)
            .Select(a => new { a.BarberId, a.StartsAt, a.EndsAt })
            .ToListAsync(ct);

        var timeOff = await db.BarberTimeOff
            .AsNoTracking()
            .Where(t => barberIds.Contains(t.BarberId))
            .Where(t => t.StartsAt < rangeEnd && t.EndsAt > rangeStart)
            .Select(t => new { t.BarberId, t.StartsAt, t.EndsAt })
            .ToListAsync(ct);

        var busyByBarber = barberIds.ToDictionary(id => id, _ => new List<BusyInterval>());
        foreach (var a in appointments)
            busyByBarber[a.BarberId].Add(new BusyInterval(a.StartsAt, a.EndsAt));
        foreach (var t in timeOff)
            busyByBarber[t.BarberId].Add(new BusyInterval(t.StartsAt, t.EndsAt));

        var earliest = ignoreNotice ? now : now.AddMinutes(settings.MinBookingNoticeMinutes);
        var closedDates = salon.ClosedDays.Select(d => d.Date).ToHashSet();

        for (var date = from; date <= to; date = date.AddDays(1))
        {
            if (closedDates.Contains(date))
                continue;

            var salonDay = salon.WorkingHours.FirstOrDefault(h => h.DayOfWeek == date.DayOfWeek && h.IsOpen);
            if (salonDay is null)
                continue;

            var salonWindow = new DayWindow(salonDay.StartTime, salonDay.EndTime);
            var byStart = new SortedDictionary<DateTime, List<Guid>>();

            foreach (var barber in barbers)
            {
                var barberDay = barber.WorkingHours.FirstOrDefault(h => h.DayOfWeek == date.DayOfWeek && h.IsWorking);
                if (barberDay is null)
                    continue;

                var free = SlotCalculator.GetFreeSlots(
                    date,
                    salonWindow,
                    new DayWindow(barberDay.StartTime, barberDay.EndTime),
                    busyByBarber[barber.Id],
                    service.DurationMinutes,
                    settings.SlotIntervalMinutes,
                    earliest,
                    zone);

                foreach (var start in free)
                {
                    if (!byStart.TryGetValue(start, out var ids))
                        byStart[start] = ids = [];
                    ids.Add(barber.Id);
                }
            }

            if (byStart.Count > 0)
                days[date] = byStart.Select(p => new AvailableSlot(p.Key, p.Value)).ToList();
        }

        return result;
    }
}

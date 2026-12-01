using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Stats;

public sealed record BarberStatsDto(
    Guid BarberId, string FirstName, string LastName, int TotalAppointments, int Completed, decimal Revenue);

public sealed record DayStatsDto(DateOnly Date, int TotalAppointments, int Completed, decimal Revenue);

/// <summary>Prihod = zbir cena (u trenutku zakazivanja) završenih termina.</summary>
public sealed record StatsSummaryDto(
    DateOnly From,
    DateOnly To,
    int TotalAppointments,
    int Completed,
    int Cancelled,
    int NoShow,
    int Upcoming,
    decimal Revenue,
    IReadOnlyList<BarberStatsDto> ByBarber,
    IReadOnlyList<DayStatsDto> ByDay);

[ApiController]
[Route("api/stats")]
[Authorize(Roles = Roles.Admin)]
public sealed class StatsController(AppDbContext db, TimeProvider time) : ControllerBase
{
    private const int MaxRangeDays = 366;

    /// <summary>Zbirna statistika za period (lokalni datumi salona, uključivo). Podrazumevano poslednjih 30 dana.</summary>
    [HttpGet("summary")]
    public async Task<ActionResult<StatsSummaryDto>> Summary([FromQuery] DateOnly? from, [FromQuery] DateOnly? to, CancellationToken ct)
    {
        var timeZoneId = await db.Salons.Select(s => s.TimeZone).FirstOrDefaultAsync(ct)
            ?? throw AppException.NotFound("Salon još nije podešen.");
        var zone = SalonTime.GetZone(timeZoneId);

        var toDate = to ?? SalonTime.LocalDate(zone, time.GetUtcNow().UtcDateTime);
        var fromDate = from ?? toDate.AddDays(-29);

        if (toDate < fromDate || toDate.DayNumber - fromDate.DayNumber > MaxRangeDays)
            throw AppException.BadRequest("invalid-range", "Opseg datuma nije ispravan",
                $"Period može biti najviše {MaxRangeDays} dana.");

        var start = SalonTime.StartOfDayUtc(zone, fromDate);
        var end = SalonTime.StartOfDayUtc(zone, toDate.AddDays(1));

        var rows = await db.Appointments
            .AsNoTracking()
            .Where(a => a.StartsAt >= start && a.StartsAt < end)
            .Select(a => new { a.BarberId, a.Status, a.PriceAtBooking, a.StartsAt })
            .ToListAsync(ct);

        var barbers = await db.Barbers
            .AsNoTracking()
            .Select(b => new { b.Id, b.User.FirstName, b.User.LastName })
            .ToListAsync(ct);

        var byBarber = barbers
            .Select(b =>
            {
                var own = rows.Where(r => r.BarberId == b.Id).ToList();
                var completed = own.Where(r => r.Status == AppointmentStatus.Completed).ToList();
                return new BarberStatsDto(b.Id, b.FirstName, b.LastName, own.Count, completed.Count,
                    completed.Sum(r => r.PriceAtBooking));
            })
            .Where(b => b.TotalAppointments > 0)
            .OrderByDescending(b => b.Revenue)
            .ThenBy(b => b.FirstName)
            .ToList();

        var byDay = rows
            .GroupBy(r => SalonTime.LocalDate(zone, r.StartsAt))
            .OrderBy(g => g.Key)
            .Select(g =>
            {
                var completed = g.Where(r => r.Status == AppointmentStatus.Completed).ToList();
                return new DayStatsDto(g.Key, g.Count(), completed.Count, completed.Sum(r => r.PriceAtBooking));
            })
            .ToList();

        return new StatsSummaryDto(
            fromDate,
            toDate,
            rows.Count,
            rows.Count(r => r.Status == AppointmentStatus.Completed),
            rows.Count(r => r.Status == AppointmentStatus.Cancelled),
            rows.Count(r => r.Status == AppointmentStatus.NoShow),
            rows.Count(r => r.Status is AppointmentStatus.Pending or AppointmentStatus.Confirmed),
            rows.Where(r => r.Status == AppointmentStatus.Completed).Sum(r => r.PriceAtBooking),
            byBarber,
            byDay);
    }
}

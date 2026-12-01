using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Salons;

[ApiController]
[Route("api/salon")]
public sealed class SalonController(AppDbContext db, TimeProvider time) : ControllerBase
{
    /// <summary>Osnovni podaci o salonu, radno vreme i podešavanja bitna za UI. Javno.</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<SalonDto>> Get(CancellationToken ct)
    {
        var salon = await db.Salons
            .AsNoTracking()
            .Include(s => s.Settings)
            .Include(s => s.WorkingHours)
            .FirstOrDefaultAsync(ct)
            ?? throw AppException.NotFound("Salon još nije podešen.");

        return SalonDto.From(salon);
    }

    /// <summary>Izmena podataka o salonu, radnog vremena i podešavanja zakazivanja.</summary>
    [HttpPut]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<SalonDto>> Update(UpdateSalonRequest request, CancellationToken ct)
    {
        var salon = await db.Salons
            .Include(s => s.Settings)
            .Include(s => s.WorkingHours)
            .FirstOrDefaultAsync(ct)
            ?? throw AppException.NotFound("Salon još nije podešen.");

        salon.Name = request.Name.Trim();
        salon.Address = request.Address.Trim();
        salon.Phone = request.Phone.Trim();
        salon.Email = request.Email.Trim();
        salon.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();

        foreach (var day in request.WorkingHours)
        {
            var existing = salon.WorkingHours.FirstOrDefault(h => h.DayOfWeek == day.DayOfWeek);
            if (existing is null)
            {
                existing = new SalonWorkingHours { DayOfWeek = day.DayOfWeek };
                salon.WorkingHours.Add(existing);
            }

            existing.IsOpen = day.IsOpen;
            existing.StartTime = day.IsOpen ? day.StartTime : TimeOnly.MinValue;
            existing.EndTime = day.IsOpen ? day.EndTime : TimeOnly.MinValue;
        }

        var settings = salon.Settings;
        settings.SlotIntervalMinutes = request.Settings.SlotIntervalMinutes;
        settings.MinBookingNoticeMinutes = request.Settings.MinBookingNoticeMinutes;
        settings.MaxBookingDaysAhead = request.Settings.MaxBookingDaysAhead;
        settings.CancellationDeadlineHours = request.Settings.CancellationDeadlineHours;
        settings.MaxActiveAppointmentsPerClient = request.Settings.MaxActiveAppointmentsPerClient;

        await db.SaveChangesAsync(ct);
        return SalonDto.From(salon);
    }

    /// <summary>Neradni dani salona (praznici). Podrazumevano samo današnji i budući.</summary>
    [HttpGet("closed-days")]
    [AllowAnonymous]
    public async Task<ActionResult<List<ClosedDayDto>>> GetClosedDays([FromQuery] bool includePast, CancellationToken ct)
    {
        var salon = await db.Salons.AsNoTracking().FirstOrDefaultAsync(ct)
            ?? throw AppException.NotFound("Salon još nije podešen.");

        var today = SalonTime.LocalDate(SalonTime.GetZone(salon.TimeZone), time.GetUtcNow().UtcDateTime);

        var days = await db.SalonClosedDays
            .AsNoTracking()
            .Where(d => includePast || d.Date >= today)
            .OrderBy(d => d.Date)
            .ToListAsync(ct);

        return days.Select(d => new ClosedDayDto(d.Id, d.Date, d.Reason)).ToList();
    }

    [HttpPost("closed-days")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ClosedDayDto>> AddClosedDay(AddClosedDayRequest request, CancellationToken ct)
    {
        var salonId = await db.Salons.Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct)
            ?? throw AppException.NotFound("Salon još nije podešen.");

        if (await db.SalonClosedDays.AnyAsync(d => d.Date == request.Date, ct))
            throw AppException.Conflict("closed-day-exists", "Dan je već označen kao neradan");

        var day = new SalonClosedDay
        {
            SalonId = salonId,
            Date = request.Date,
            Reason = string.IsNullOrWhiteSpace(request.Reason) ? null : request.Reason.Trim(),
        };
        db.SalonClosedDays.Add(day);
        await db.SaveChangesAsync(ct);

        return Created($"/api/salon/closed-days/{day.Id}", new ClosedDayDto(day.Id, day.Date, day.Reason));
    }

    [HttpDelete("closed-days/{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> RemoveClosedDay(Guid id, CancellationToken ct)
    {
        var deleted = await db.SalonClosedDays.Where(d => d.Id == id).ExecuteDeleteAsync(ct);
        if (deleted == 0)
            throw AppException.NotFound("Neradni dan ne postoji.");

        return NoContent();
    }
}

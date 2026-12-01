using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using BarberBook.Api.Features.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Barbers;

[ApiController]
[Route("api/barbers")]
public sealed class BarbersController(AppDbContext db, TimeProvider time) : ControllerBase
{
    private static readonly PasswordHasher<User> Hasher = new();

    // --- Čitanje (javno) ---------------------------------------------------

    /// <summary>Aktivni frizeri; ?serviceId= filtrira po usluzi. Admin može tražiti i neaktivne.</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<BarberDto>>> List(
        [FromQuery] Guid? serviceId, [FromQuery] bool includeInactive, CancellationToken ct)
    {
        var isAdmin = User.IsInRole(Roles.Admin);
        var showAll = includeInactive && isAdmin;

        var barbers = await db.Barbers
            .AsNoTracking()
            .Include(b => b.User)
            .Include(b => b.Services)
            .Where(b => showAll || (b.IsActive && b.User.IsActive))
            .Where(b => serviceId == null || b.Services.Any(s => s.ServiceId == serviceId))
            .OrderBy(b => b.User.FirstName)
            .ThenBy(b => b.User.LastName)
            .ToListAsync(ct);

        return barbers.Select(b => BarberDto.From(b, isAdmin)).ToList();
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<BarberDto>> Get(Guid id, CancellationToken ct)
    {
        var isAdmin = User.IsInRole(Roles.Admin);

        var barber = await db.Barbers
            .AsNoTracking()
            .Include(b => b.User)
            .Include(b => b.Services)
            .FirstOrDefaultAsync(b => b.Id == id && (isAdmin || b.IsActive), ct)
            ?? throw AppException.NotFound("Frizer ne postoji.");

        return BarberDto.From(barber, isAdmin);
    }

    /// <summary>Frizerski profil prijavljenog frizera (da frontend zna njegov barberId).</summary>
    [HttpGet("me")]
    [Authorize(Roles = Roles.Barber)]
    public async Task<ActionResult<BarberDto>> Me(CancellationToken ct)
    {
        var userId = User.GetUserId();

        var barber = await db.Barbers
            .AsNoTracking()
            .Include(b => b.User)
            .Include(b => b.Services)
            .FirstOrDefaultAsync(b => b.UserId == userId, ct)
            ?? throw AppException.NotFound("Vaš nalog nije povezan sa frizerskim profilom.");

        return BarberDto.From(barber, includeContact: true);
    }

    // --- Upravljanje (admin) ----------------------------------------------

    /// <summary>Pravi nalog frizera (uloga Barber) i njegov profil. Radno vreme se preuzima od salona.</summary>
    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<BarberDto>> Create(CreateBarberRequest request, CancellationToken ct)
    {
        var email = AuthService.NormalizeEmail(request.Email);
        if (await db.Users.AnyAsync(u => u.Email == email, ct))
            throw AppException.Conflict("email-taken", "Email je već registrovan",
                "Nalog sa ovom email adresom već postoji.");

        var serviceIds = await ValidateServiceIdsAsync(request.ServiceIds, ct);

        var user = new User
        {
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Email = email,
            Phone = request.Phone.Trim(),
            Role = UserRole.Barber,
        };
        user.PasswordHash = Hasher.HashPassword(user, request.Password);

        var barber = new Barber
        {
            User = user,
            Bio = NullIfBlank(request.Bio),
            PhotoUrl = NullIfBlank(request.PhotoUrl),
        };
        barber.Services.AddRange(serviceIds.Select(id => new BarberService { ServiceId = id }));

        var salonHours = await db.SalonWorkingHours.AsNoTracking().ToListAsync(ct);
        barber.WorkingHours.AddRange(Enum.GetValues<DayOfWeek>().Select(day =>
        {
            var salonDay = salonHours.FirstOrDefault(h => h.DayOfWeek == day);
            return new BarberWorkingHours
            {
                DayOfWeek = day,
                IsWorking = salonDay?.IsOpen ?? false,
                StartTime = salonDay?.StartTime ?? TimeOnly.MinValue,
                EndTime = salonDay?.EndTime ?? TimeOnly.MinValue,
            };
        }));

        db.Barbers.Add(barber);
        await db.SaveChangesAsync(ct);

        return Created($"/api/barbers/{barber.Id}", BarberDto.From(barber, includeContact: true));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<BarberDto>> Update(Guid id, UpdateBarberRequest request, CancellationToken ct)
    {
        var barber = await db.Barbers
            .Include(b => b.User)
            .Include(b => b.Services)
            .FirstOrDefaultAsync(b => b.Id == id, ct)
            ?? throw AppException.NotFound("Frizer ne postoji.");

        var serviceIds = await ValidateServiceIdsAsync(request.ServiceIds, ct);
        var isActive = request.IsActive ?? barber.IsActive;

        if (barber.IsActive && !isActive)
            await EnsureNoUpcomingAppointmentsAsync(id, ct);

        barber.User.FirstName = request.FirstName.Trim();
        barber.User.LastName = request.LastName.Trim();
        barber.User.Phone = request.Phone.Trim();
        barber.User.IsActive = isActive;
        barber.Bio = NullIfBlank(request.Bio);
        barber.PhotoUrl = NullIfBlank(request.PhotoUrl);
        barber.IsActive = isActive;

        barber.Services.RemoveAll(s => !serviceIds.Contains(s.ServiceId));
        var existing = barber.Services.Select(s => s.ServiceId).ToHashSet();
        barber.Services.AddRange(serviceIds.Where(sid => !existing.Contains(sid))
            .Select(sid => new BarberService { BarberId = id, ServiceId = sid }));

        await db.SaveChangesAsync(ct);
        return BarberDto.From(barber, includeContact: true);
    }

    /// <summary>Deaktivacija: frizer se više ne može zakazati niti prijaviti; istorija termina ostaje.</summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        var barber = await db.Barbers.Include(b => b.User).FirstOrDefaultAsync(b => b.Id == id, ct)
            ?? throw AppException.NotFound("Frizer ne postoji.");

        await EnsureNoUpcomingAppointmentsAsync(id, ct);

        barber.IsActive = false;
        barber.User.IsActive = false;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // --- Radno vreme -------------------------------------------------------

    [HttpGet("{id:guid}/working-hours")]
    [AllowAnonymous]
    public async Task<ActionResult<List<WorkingHoursDto>>> GetWorkingHours(Guid id, CancellationToken ct)
    {
        if (!await db.Barbers.AnyAsync(b => b.Id == id, ct))
            throw AppException.NotFound("Frizer ne postoji.");

        var hours = await db.BarberWorkingHours.AsNoTracking().Where(h => h.BarberId == id).ToListAsync(ct);
        return ToDtos(hours);
    }

    /// <summary>Nedeljni raspored frizera: svih 7 dana, jedan interval po danu.</summary>
    [HttpPut("{id:guid}/working-hours")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<WorkingHoursDto>>> UpdateWorkingHours(
        Guid id, List<WorkingHoursDto> request, CancellationToken ct)
    {
        if (request.Count != 7 || request.Select(d => d.DayOfWeek).Distinct().Count() != 7)
            throw AppException.BadRequest("invalid-working-hours", "Radno vreme nije ispravno",
                "Radno vreme mora sadržati svih 7 dana, svaki tačno jednom.");

        if (request.Any(d => d.IsWorking && d.StartTime >= d.EndTime))
            throw AppException.BadRequest("invalid-working-hours", "Radno vreme nije ispravno",
                "Za radne dane kraj mora biti posle početka.");

        if (!await db.Barbers.AnyAsync(b => b.Id == id, ct))
            throw AppException.NotFound("Frizer ne postoji.");

        var hours = await db.BarberWorkingHours.Where(h => h.BarberId == id).ToListAsync(ct);

        foreach (var day in request)
        {
            var existing = hours.FirstOrDefault(h => h.DayOfWeek == day.DayOfWeek);
            if (existing is null)
            {
                existing = new BarberWorkingHours { BarberId = id, DayOfWeek = day.DayOfWeek };
                db.BarberWorkingHours.Add(existing);
                hours.Add(existing);
            }

            existing.IsWorking = day.IsWorking;
            existing.StartTime = day.IsWorking ? day.StartTime : TimeOnly.MinValue;
            existing.EndTime = day.IsWorking ? day.EndTime : TimeOnly.MinValue;
        }

        await db.SaveChangesAsync(ct);
        return ToDtos(hours);
    }

    // --- Odsustva (frizer za sebe, admin za sve) --------------------------

    /// <summary>Tekuća i buduća odsustva frizera.</summary>
    [HttpGet("{id:guid}/time-off")]
    [Authorize(Roles = Roles.BarberOrAdmin)]
    public async Task<ActionResult<List<TimeOffDto>>> GetTimeOff(Guid id, CancellationToken ct)
    {
        await EnsureCanManageAsync(id, ct);
        var now = time.GetUtcNow().UtcDateTime;

        var items = await db.BarberTimeOff
            .AsNoTracking()
            .Where(t => t.BarberId == id && t.EndsAt > now)
            .OrderBy(t => t.StartsAt)
            .ToListAsync(ct);

        return items.Select(t => new TimeOffDto(t.Id, t.StartsAt, t.EndsAt, t.Reason)).ToList();
    }

    [HttpPost("{id:guid}/time-off")]
    [Authorize(Roles = Roles.BarberOrAdmin)]
    public async Task<ActionResult<TimeOffDto>> AddTimeOff(Guid id, CreateTimeOffRequest request, CancellationToken ct)
    {
        await EnsureCanManageAsync(id, ct);

        var startsAt = SalonTime.AsUtc(request.StartsAt);
        var endsAt = SalonTime.AsUtc(request.EndsAt);

        var conflicts = await db.Appointments.CountAsync(a =>
            a.BarberId == id
            && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed)
            && a.StartsAt < endsAt && a.EndsAt > startsAt, ct);

        if (conflicts > 0)
            throw AppException.Conflict("time-off-conflict", "U tom periodu postoje zakazani termini",
                $"Broj zakazanih termina u izabranom periodu: {conflicts}. Prvo ih otkažite, pa unesite odsustvo.");

        var timeOff = new BarberTimeOff
        {
            BarberId = id,
            StartsAt = startsAt,
            EndsAt = endsAt,
            Reason = NullIfBlank(request.Reason),
        };
        db.BarberTimeOff.Add(timeOff);
        await db.SaveChangesAsync(ct);

        return Created($"/api/barbers/{id}/time-off/{timeOff.Id}",
            new TimeOffDto(timeOff.Id, timeOff.StartsAt, timeOff.EndsAt, timeOff.Reason));
    }

    [HttpDelete("{id:guid}/time-off/{timeOffId:guid}")]
    [Authorize(Roles = Roles.BarberOrAdmin)]
    public async Task<IActionResult> RemoveTimeOff(Guid id, Guid timeOffId, CancellationToken ct)
    {
        await EnsureCanManageAsync(id, ct);

        var deleted = await db.BarberTimeOff.Where(t => t.Id == timeOffId && t.BarberId == id).ExecuteDeleteAsync(ct);
        if (deleted == 0)
            throw AppException.NotFound("Odsustvo ne postoji.");

        return NoContent();
    }

    // --- Pomoćne metode ----------------------------------------------------

    /// <summary>Admin upravlja svima; frizer samo svojim profilom.</summary>
    private async Task EnsureCanManageAsync(Guid barberId, CancellationToken ct)
    {
        var ownerUserId = await db.Barbers.Where(b => b.Id == barberId).Select(b => (Guid?)b.UserId).FirstOrDefaultAsync(ct)
            ?? throw AppException.NotFound("Frizer ne postoji.");

        if (User.IsInRole(Roles.Admin))
            return;

        if (ownerUserId != User.GetUserId())
            throw AppException.Forbidden("Možete upravljati samo svojim odsustvima.");
    }

    private async Task EnsureNoUpcomingAppointmentsAsync(Guid barberId, CancellationToken ct)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var upcoming = await db.Appointments.CountAsync(a =>
            a.BarberId == barberId
            && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed)
            && a.EndsAt > now, ct);

        if (upcoming > 0)
            throw AppException.Conflict("barber-has-appointments", "Frizer ima zakazane termine",
                $"Broj predstojećih termina: {upcoming}. Prvo ih otkažite, pa deaktivirajte frizera.");
    }

    private async Task<List<Guid>> ValidateServiceIdsAsync(List<Guid>? serviceIds, CancellationToken ct)
    {
        var ids = (serviceIds ?? []).Distinct().ToList();
        if (ids.Count == 0)
            return ids;

        var known = await db.Services.Where(s => ids.Contains(s.Id)).Select(s => s.Id).ToListAsync(ct);
        if (known.Count != ids.Count)
            throw AppException.BadRequest("validation", "Podaci nisu ispravni", errors:
                new Dictionary<string, string[]> { ["serviceIds"] = ["Neka od izabranih usluga ne postoji."] });

        return ids;
    }

    private static List<WorkingHoursDto> ToDtos(IEnumerable<BarberWorkingHours> hours) =>
        hours
            .OrderBy(h => ((int)h.DayOfWeek + 6) % 7) // ponedeljak prvi
            .Select(h => new WorkingHoursDto(h.DayOfWeek, h.StartTime, h.EndTime, h.IsWorking))
            .ToList();

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

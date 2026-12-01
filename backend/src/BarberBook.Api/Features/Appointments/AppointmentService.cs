using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using BarberBook.Api.Features.Availability;
using BarberBook.Api.Features.Realtime;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Appointments;

public sealed class AppointmentService(
    AppDbContext db,
    AvailabilityService availability,
    AppointmentNotifier notifier,
    TimeProvider time)
{
    private const int MaxPageSize = 200;

    // --- Kreiranje ---------------------------------------------------------

    /// <summary>
    /// Zakazuje termin. Provera slobodnog slota i upis idu u jednoj transakciji, pod
    /// zaključavanjem po klijentu i po frizeru (sp_getapplock), pa dva istovremena zahteva
    /// za isti slot ne mogu oba da uspeju — drugi dobija 409 slot-taken.
    /// </summary>
    public async Task<AppointmentDto> CreateAsync(
        CreateAppointmentRequest request, Guid userId, UserRole role, CancellationToken ct)
    {
        var isAdmin = role == UserRole.Admin;
        var clientId = isAdmin ? request.ClientId ?? throw ClientRequired() : userId;

        if (isAdmin && !await db.Users.AnyAsync(u => u.Id == clientId && u.Role == UserRole.Client && u.IsActive, ct))
            throw AppException.NotFound("Izabrani klijent ne postoji.");

        var startsAt = SalonTime.AsUtc(request.StartsAt);
        var salon = await availability.LoadSalonAsync(ct);
        var zone = SalonTime.GetZone(salon.TimeZone);
        var localDate = SalonTime.LocalDate(zone, startsAt);
        var now = time.GetUtcNow().UtcDateTime;

        Guid appointmentId;

        await using (var transaction = await db.Database.BeginTransactionAsync(ct))
        {
            // Redosled zaključavanja je uvek isti (klijent, pa frizeri po Id-u) → nema deadlock-a.
            await LockAsync($"client:{clientId}", ct);

            if (!isAdmin)
            {
                var active = await db.Appointments.CountAsync(a =>
                    a.ClientId == clientId
                    && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed)
                    && a.EndsAt > now, ct);

                var max = salon.Settings.MaxActiveAppointmentsPerClient;
                if (active >= max)
                    throw AppException.Conflict("too-many-appointments", "Dostigli ste najveći broj termina",
                        $"Možete imati najviše {max} predstojećih termina. Otkažite neki da biste zakazali novi.");
            }

            var candidateIds = await db.Barbers
                .Where(b => b.IsActive && b.User.IsActive)
                .Where(b => b.Services.Any(s => s.ServiceId == request.ServiceId))
                .Where(b => request.BarberId == null || b.Id == request.BarberId)
                .OrderBy(b => b.Id)
                .Select(b => b.Id)
                .ToListAsync(ct);

            foreach (var candidateId in candidateIds)
                await LockAsync($"barber:{candidateId}", ct);

            var result = await availability.GetSlotsAsync(
                request.ServiceId, localDate, localDate, request.BarberId, ignoreNotice: isAdmin, ct);

            var slot = result.Days.TryGetValue(localDate, out var slots)
                ? slots.FirstOrDefault(s => s.StartsAt == startsAt)
                : null;

            if (slot is null)
                throw AppException.Conflict("slot-taken", "Termin više nije slobodan",
                    "Izabrani termin je u međuvremenu rezervisan ili više nije dostupan. Izaberite drugi termin.");

            var endsAt = startsAt.AddMinutes(result.Service.DurationMinutes);

            var clientBusy = await db.Appointments.AnyAsync(a =>
                a.ClientId == clientId
                && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed)
                && a.StartsAt < endsAt && a.EndsAt > startsAt, ct);

            if (clientBusy)
                throw AppException.Conflict("client-overlap", "Već postoji termin u to vreme",
                    "Klijent već ima zakazan termin koji se preklapa sa izabranim vremenom.");

            var barberId = request.BarberId ?? await PickBarberAsync(slot.BarberIds, zone, localDate, ct);

            var appointment = new Appointment
            {
                ClientId = clientId,
                BarberId = barberId,
                ServiceId = result.Service.Id,
                StartsAt = startsAt,
                EndsAt = endsAt,
                // v1: nema ručne potvrde, termin je odmah potvrđen.
                Status = AppointmentStatus.Confirmed,
                PriceAtBooking = result.Service.Price,
                Note = NullIfBlank(request.Note),
            };

            db.Appointments.Add(appointment);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            appointmentId = appointment.Id;
        }

        var created = await Detailed().AsNoTracking().FirstAsync(a => a.Id == appointmentId, ct);
        var dto = AppointmentDto.From(created);
        await notifier.CreatedAsync(dto, created.Barber.UserId, localDate);
        return dto;
    }

    /// <summary>"Bilo koji frizer": među slobodnima bira onog sa najmanje termina tog dana.</summary>
    private async Task<Guid> PickBarberAsync(List<Guid> freeBarberIds, TimeZoneInfo zone, DateOnly localDate, CancellationToken ct)
    {
        if (freeBarberIds.Count == 1)
            return freeBarberIds[0];

        var dayStart = SalonTime.StartOfDayUtc(zone, localDate);
        var dayEnd = SalonTime.StartOfDayUtc(zone, localDate.AddDays(1));

        var booked = await db.Appointments
            .Where(a => freeBarberIds.Contains(a.BarberId))
            .Where(a => a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed)
            .Where(a => a.StartsAt >= dayStart && a.StartsAt < dayEnd)
            .Select(a => a.BarberId)
            .ToListAsync(ct);

        return freeBarberIds
            .OrderBy(id => booked.Count(b => b == id))
            .ThenBy(id => id)
            .First();
    }

    private Task LockAsync(string resource, CancellationToken ct) =>
        db.Database.ExecuteSqlRawAsync(
            "DECLARE @result int; "
            + "EXEC @result = sp_getapplock @Resource = {0}, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000; "
            + "IF @result < 0 THROW 51000, 'Zakljucavanje rasporeda nije uspelo.', 1;",
            new object[] { resource },
            ct);

    // --- Čitanje -----------------------------------------------------------

    public async Task<List<AppointmentDto>> GetMineAsync(Guid userId, bool upcoming, CancellationToken ct)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var mine = Detailed().AsNoTracking().Where(a => a.ClientId == userId);

        List<Appointment> items;
        if (upcoming)
        {
            items = await mine
                .Where(a => a.EndsAt > now
                    && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed))
                .OrderBy(a => a.StartsAt)
                .ToListAsync(ct);
        }
        else
        {
            items = await mine
                .Where(a => a.EndsAt <= now
                    || (a.Status != AppointmentStatus.Pending && a.Status != AppointmentStatus.Confirmed))
                .OrderByDescending(a => a.StartsAt)
                .Take(50)
                .ToListAsync(ct);
        }

        return items.Select(AppointmentDto.From).ToList();
    }

    /// <summary>Lista za frizera (samo svoji termini) i admina. Datumi su lokalni datumi salona, uključivo.</summary>
    public async Task<PagedResult<AppointmentDto>> ListAsync(
        DateOnly? from, DateOnly? to, Guid? barberId, AppointmentStatus? status,
        int page, int pageSize, Guid userId, UserRole role, CancellationToken ct)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, MaxPageSize);

        if (role == UserRole.Barber)
            barberId = await GetBarberIdAsync(userId, ct);

        var query = Detailed().AsNoTracking();

        if (barberId is { } id)
            query = query.Where(a => a.BarberId == id);
        if (status is { } wanted)
            query = query.Where(a => a.Status == wanted);

        if (from is not null || to is not null)
        {
            var salon = await availability.LoadSalonAsync(ct);
            var zone = SalonTime.GetZone(salon.TimeZone);

            if (from is { } fromDate)
            {
                var start = SalonTime.StartOfDayUtc(zone, fromDate);
                query = query.Where(a => a.StartsAt >= start);
            }
            if (to is { } toDate)
            {
                var end = SalonTime.StartOfDayUtc(zone, toDate.AddDays(1));
                query = query.Where(a => a.StartsAt < end);
            }
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderBy(a => a.StartsAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new PagedResult<AppointmentDto>(items.Select(AppointmentDto.From).ToList(), page, pageSize, total);
    }

    public async Task<AppointmentDto> GetAsync(Guid id, Guid userId, UserRole role, CancellationToken ct)
    {
        var appointment = await Detailed().AsNoTracking().FirstOrDefaultAsync(a => a.Id == id, ct)
            ?? throw NotFound();

        EnsureCanAccess(appointment, userId, role);
        return AppointmentDto.From(appointment);
    }

    // --- Promene statusa ---------------------------------------------------

    public async Task<AppointmentDto> CancelAsync(Guid id, string? reason, Guid userId, UserRole role, CancellationToken ct)
    {
        var appointment = await Detailed().FirstOrDefaultAsync(a => a.Id == id, ct) ?? throw NotFound();
        EnsureCanAccess(appointment, userId, role);
        EnsureTransition(appointment, AppointmentStatus.Cancelled);

        var salon = await availability.LoadSalonAsync(ct);

        if (role == UserRole.Client)
        {
            var deadlineHours = salon.Settings.CancellationDeadlineHours;
            var now = time.GetUtcNow().UtcDateTime;
            if (now > appointment.StartsAt.AddHours(-deadlineHours))
                throw AppException.Conflict("cancellation-too-late", "Rok za otkazivanje je prošao",
                    $"Termin možete otkazati najkasnije {deadlineHours} h pre početka. Pozovite salon.");
        }

        appointment.Status = AppointmentStatus.Cancelled;
        appointment.CancelledBy = role switch
        {
            UserRole.Admin => CancelledBy.Admin,
            UserRole.Barber => CancelledBy.Barber,
            _ => CancelledBy.Client,
        };
        appointment.CancellationReason = NullIfBlank(reason);

        await db.SaveChangesAsync(ct);

        var dto = AppointmentDto.From(appointment);
        var localDate = SalonTime.LocalDate(SalonTime.GetZone(salon.TimeZone), appointment.StartsAt);
        await notifier.CancelledAsync(dto, appointment.Barber.UserId, localDate);
        return dto;
    }

    public Task<AppointmentDto> CompleteAsync(Guid id, Guid userId, UserRole role, CancellationToken ct) =>
        FinishAsync(id, AppointmentStatus.Completed, userId, role, ct);

    public Task<AppointmentDto> MarkNoShowAsync(Guid id, Guid userId, UserRole role, CancellationToken ct) =>
        FinishAsync(id, AppointmentStatus.NoShow, userId, role, ct);

    private async Task<AppointmentDto> FinishAsync(Guid id, AppointmentStatus status, Guid userId, UserRole role, CancellationToken ct)
    {
        var appointment = await Detailed().FirstOrDefaultAsync(a => a.Id == id, ct) ?? throw NotFound();
        EnsureCanAccess(appointment, userId, role);
        EnsureTransition(appointment, status);

        if (appointment.StartsAt > time.GetUtcNow().UtcDateTime)
            throw AppException.Conflict("appointment-not-started", "Termin još nije počeo",
                "Termin možete označiti tek kada počne. Ako klijent ne dolazi, otkažite termin.");

        appointment.Status = status;
        await db.SaveChangesAsync(ct);
        return AppointmentDto.From(appointment);
    }

    // --- Pomoćne metode ----------------------------------------------------

    private IQueryable<Appointment> Detailed() =>
        db.Appointments
            .Include(a => a.Service)
            .Include(a => a.Barber).ThenInclude(b => b.User)
            .Include(a => a.Client);

    private async Task<Guid> GetBarberIdAsync(Guid userId, CancellationToken ct) =>
        await db.Barbers.Where(b => b.UserId == userId).Select(b => (Guid?)b.Id).FirstOrDefaultAsync(ct)
        ?? throw AppException.Forbidden("Vaš nalog nije povezan sa frizerskim profilom.");

    /// <summary>Klijent vidi svoje termine, frizer svoje, admin sve.</summary>
    private static void EnsureCanAccess(Appointment appointment, Guid userId, UserRole role)
    {
        var allowed = role switch
        {
            UserRole.Admin => true,
            UserRole.Barber => appointment.Barber.UserId == userId,
            _ => appointment.ClientId == userId,
        };

        // 404 umesto 403: ne otkrivamo da tuđi termin postoji.
        if (!allowed)
            throw NotFound();
    }

    private static void EnsureTransition(Appointment appointment, AppointmentStatus to)
    {
        if (!AppointmentStatusRules.CanTransition(appointment.Status, to))
            throw AppException.Conflict("invalid-status", "Status termina se ne može promeniti",
                "Termin je već otkazan ili završen.");
    }

    private static AppException NotFound() => AppException.NotFound("Termin ne postoji.");

    private static AppException ClientRequired() =>
        AppException.BadRequest("validation", "Podaci nisu ispravni", errors:
            new Dictionary<string, string[]> { ["clientId"] = ["Izaberite klijenta."] });

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

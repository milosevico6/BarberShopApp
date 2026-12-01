using BarberBook.Api.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BarberBook.Api.Features.Availability;

public sealed record SlotDto(DateTime StartsAt, IReadOnlyList<Guid> BarberIds);

public sealed record AvailabilityDto(DateOnly Date, IReadOnlyList<SlotDto> Slots);

public sealed record AvailableDaysDto(IReadOnlyList<DateOnly> Dates);

[ApiController]
[Route("api/availability")]
[AllowAnonymous]
public sealed class AvailabilityController(AvailabilityService availability) : ControllerBase
{
    private const int MaxRangeDays = 62;

    /// <summary>Slobodni slotovi za uslugu na dati (lokalni) datum. Bez barberId = svi frizeri koji rade uslugu.</summary>
    [HttpGet]
    public async Task<ActionResult<AvailabilityDto>> Get(
        [FromQuery] Guid serviceId, [FromQuery] DateOnly date, [FromQuery] Guid? barberId, CancellationToken ct)
    {
        var result = await availability.GetSlotsAsync(serviceId, date, date, barberId, ignoreNotice: false, ct);
        var slots = result.Days.TryGetValue(date, out var found)
            ? found.Select(s => new SlotDto(s.StartsAt, s.BarberIds)).ToList()
            : new List<SlotDto>();

        return new AvailabilityDto(date, slots);
    }

    /// <summary>Datumi u opsegu koji imaju bar jedan slobodan slot (za kalendar).</summary>
    [HttpGet("days")]
    public async Task<ActionResult<AvailableDaysDto>> Days(
        [FromQuery] Guid serviceId, [FromQuery] DateOnly from, [FromQuery] DateOnly to, [FromQuery] Guid? barberId, CancellationToken ct)
    {
        if (to < from || to.DayNumber - from.DayNumber > MaxRangeDays)
            throw AppException.BadRequest("invalid-range", "Opseg datuma nije ispravan",
                $"Opseg može biti najviše {MaxRangeDays} dana.");

        var result = await availability.GetSlotsAsync(serviceId, from, to, barberId, ignoreNotice: false, ct);
        return new AvailableDaysDto(result.Days.Keys.Order().ToList());
    }
}

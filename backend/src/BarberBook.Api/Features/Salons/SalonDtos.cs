using BarberBook.Api.Domain;

namespace BarberBook.Api.Features.Salons;

public sealed record SalonDto(
    Guid Id,
    string Name,
    string Address,
    string Phone,
    string Email,
    string? Description,
    string TimeZone,
    IReadOnlyList<SalonWorkingHoursDto> WorkingHours,
    SalonSettingsDto Settings)
{
    public static SalonDto From(Salon salon) => new(
        salon.Id,
        salon.Name,
        salon.Address,
        salon.Phone,
        salon.Email,
        salon.Description,
        salon.TimeZone,
        salon.WorkingHours
            .OrderBy(h => MondayFirst(h.DayOfWeek))
            .Select(h => new SalonWorkingHoursDto(h.DayOfWeek, h.StartTime, h.EndTime, h.IsOpen))
            .ToList(),
        SalonSettingsDto.From(salon.Settings));

    /// <summary>U Srbiji nedelja počinje ponedeljkom.</summary>
    private static int MondayFirst(DayOfWeek day) => ((int)day + 6) % 7;
}

public sealed record SalonWorkingHoursDto(DayOfWeek DayOfWeek, TimeOnly StartTime, TimeOnly EndTime, bool IsOpen);

public sealed record SalonSettingsDto(
    int SlotIntervalMinutes,
    int MinBookingNoticeMinutes,
    int MaxBookingDaysAhead,
    int CancellationDeadlineHours,
    int MaxActiveAppointmentsPerClient)
{
    public static SalonSettingsDto From(SalonSettings s) => new(
        s.SlotIntervalMinutes,
        s.MinBookingNoticeMinutes,
        s.MaxBookingDaysAhead,
        s.CancellationDeadlineHours,
        s.MaxActiveAppointmentsPerClient);
}

public sealed record UpdateSalonRequest(
    string Name,
    string Address,
    string Phone,
    string Email,
    string? Description,
    List<SalonWorkingHoursDto> WorkingHours,
    SalonSettingsDto Settings);

public sealed record ClosedDayDto(Guid Id, DateOnly Date, string? Reason);

public sealed record AddClosedDayRequest(DateOnly Date, string? Reason);

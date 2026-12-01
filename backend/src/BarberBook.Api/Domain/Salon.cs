namespace BarberBook.Api.Domain;

public class Salon
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Description { get; set; }

    /// <summary>IANA zona, npr. "Europe/Belgrade".</summary>
    public string TimeZone { get; set; } = "Europe/Belgrade";

    public SalonSettings Settings { get; set; } = null!;
    public List<SalonWorkingHours> WorkingHours { get; set; } = [];
    public List<SalonClosedDay> ClosedDays { get; set; } = [];
}

/// <summary>Podesiva poslovna pravila (vidi PROJECT_CONTEXT.md, sekcija 5).</summary>
public class SalonSettings
{
    public Guid SalonId { get; set; }
    public Salon Salon { get; set; } = null!;

    public int SlotIntervalMinutes { get; set; } = 15;
    public int MinBookingNoticeMinutes { get; set; } = 60;
    public int MaxBookingDaysAhead { get; set; } = 30;
    public int CancellationDeadlineHours { get; set; } = 2;
    public int MaxActiveAppointmentsPerClient { get; set; } = 3;
}

public class SalonWorkingHours
{
    public Guid Id { get; set; }
    public Guid SalonId { get; set; }
    public Salon Salon { get; set; } = null!;

    public DayOfWeek DayOfWeek { get; set; }

    /// <summary>Lokalno vreme salona.</summary>
    public TimeOnly StartTime { get; set; }

    /// <summary>Lokalno vreme salona.</summary>
    public TimeOnly EndTime { get; set; }

    public bool IsOpen { get; set; }
}

public class SalonClosedDay
{
    public Guid Id { get; set; }
    public Guid SalonId { get; set; }
    public Salon Salon { get; set; } = null!;

    /// <summary>Lokalni datum salona.</summary>
    public DateOnly Date { get; set; }

    public string? Reason { get; set; }
}

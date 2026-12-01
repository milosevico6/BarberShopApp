namespace BarberBook.Api.Domain;

public class Barber
{
    public Guid Id { get; set; }

    /// <summary>Nalog frizera (ime, prezime, email, telefon su na User-u).</summary>
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public string? Bio { get; set; }
    public string? PhotoUrl { get; set; }
    public bool IsActive { get; set; } = true;

    public List<BarberService> Services { get; set; } = [];
    public List<BarberWorkingHours> WorkingHours { get; set; } = [];
    public List<BarberTimeOff> TimeOff { get; set; } = [];
    public List<Appointment> Appointments { get; set; } = [];
}

/// <summary>Koje usluge frizer radi (veza više-prema-više).</summary>
public class BarberService
{
    public Guid BarberId { get; set; }
    public Barber Barber { get; set; } = null!;

    public Guid ServiceId { get; set; }
    public Service Service { get; set; } = null!;
}

/// <summary>Jedan interval po danu u nedelji (v1).</summary>
public class BarberWorkingHours
{
    public Guid Id { get; set; }
    public Guid BarberId { get; set; }
    public Barber Barber { get; set; } = null!;

    public DayOfWeek DayOfWeek { get; set; }

    /// <summary>Lokalno vreme salona.</summary>
    public TimeOnly StartTime { get; set; }

    /// <summary>Lokalno vreme salona.</summary>
    public TimeOnly EndTime { get; set; }

    public bool IsWorking { get; set; }
}

public class BarberTimeOff
{
    public Guid Id { get; set; }
    public Guid BarberId { get; set; }
    public Barber Barber { get; set; } = null!;

    /// <summary>UTC.</summary>
    public DateTime StartsAt { get; set; }

    /// <summary>UTC.</summary>
    public DateTime EndsAt { get; set; }

    public string? Reason { get; set; }
}

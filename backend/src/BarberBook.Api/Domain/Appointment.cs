namespace BarberBook.Api.Domain;

public class Appointment
{
    public Guid Id { get; set; }

    public Guid ClientId { get; set; }
    public User Client { get; set; } = null!;

    public Guid BarberId { get; set; }
    public Barber Barber { get; set; } = null!;

    public Guid ServiceId { get; set; }
    public Service Service { get; set; } = null!;

    /// <summary>UTC.</summary>
    public DateTime StartsAt { get; set; }

    /// <summary>UTC.</summary>
    public DateTime EndsAt { get; set; }

    public AppointmentStatus Status { get; set; } = AppointmentStatus.Pending;

    /// <summary>Cena usluge u trenutku zakazivanja (RSD).</summary>
    public decimal PriceAtBooking { get; set; }

    public string? Note { get; set; }
    public CancelledBy? CancelledBy { get; set; }
    public string? CancellationReason { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    /// <summary>Optimistička konkurentnost (SQL Server rowversion).</summary>
    public byte[] RowVersion { get; set; } = [];
}

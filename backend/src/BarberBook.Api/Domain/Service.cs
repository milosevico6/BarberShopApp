namespace BarberBook.Api.Domain;

/// <summary>Usluga salona (šišanje, brijanje...).</summary>
public class Service
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationMinutes { get; set; }

    /// <summary>RSD.</summary>
    public decimal Price { get; set; }

    public bool IsActive { get; set; } = true;

    public List<BarberService> Barbers { get; set; } = [];
}

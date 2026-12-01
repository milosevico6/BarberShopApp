using BarberBook.Api.Domain;
using FluentValidation;

namespace BarberBook.Api.Features.Appointments;

public sealed record AppointmentServiceDto(Guid Id, string Name, int DurationMinutes, decimal Price);

public sealed record AppointmentBarberDto(Guid Id, string FirstName, string LastName);

public sealed record AppointmentClientDto(Guid Id, string FirstName, string LastName, string Phone);

public sealed record AppointmentDto(
    Guid Id,
    DateTime StartsAt,
    DateTime EndsAt,
    AppointmentStatus Status,
    AppointmentServiceDto Service,
    AppointmentBarberDto Barber,
    AppointmentClientDto Client,
    string? Note,
    CancelledBy? CancelledBy,
    string? CancellationReason,
    DateTime CreatedAt)
{
    /// <summary>Zahteva učitane Service, Barber.User i Client. Cena je ona iz trenutka zakazivanja.</summary>
    public static AppointmentDto From(Appointment a) => new(
        a.Id,
        a.StartsAt,
        a.EndsAt,
        a.Status,
        new AppointmentServiceDto(a.Service.Id, a.Service.Name, a.Service.DurationMinutes, a.PriceAtBooking),
        new AppointmentBarberDto(a.Barber.Id, a.Barber.User.FirstName, a.Barber.User.LastName),
        new AppointmentClientDto(a.Client.Id, a.Client.FirstName, a.Client.LastName, a.Client.Phone),
        a.Note,
        a.CancelledBy,
        a.CancellationReason,
        a.CreatedAt);
}

/// <param name="BarberId">null = bilo koji slobodan frizer.</param>
/// <param name="ClientId">Samo admin (ručno zakazivanje za klijenta).</param>
public sealed record CreateAppointmentRequest(Guid ServiceId, Guid? BarberId, DateTime StartsAt, string? Note, Guid? ClientId);

public sealed record CancelAppointmentRequest(string? Reason);

public sealed class CreateAppointmentRequestValidator : AbstractValidator<CreateAppointmentRequest>
{
    public CreateAppointmentRequestValidator()
    {
        RuleFor(x => x.ServiceId).NotEmpty().WithMessage("Izaberite uslugu.");
        RuleFor(x => x.StartsAt).NotEmpty().WithMessage("Izaberite termin.");
        RuleFor(x => x.Note).MaximumLength(500).WithMessage("Napomena može imati najviše 500 karaktera.");
    }
}

public sealed class CancelAppointmentRequestValidator : AbstractValidator<CancelAppointmentRequest>
{
    public CancelAppointmentRequestValidator()
    {
        RuleFor(x => x.Reason).MaximumLength(500).WithMessage("Razlog može imati najviše 500 karaktera.");
    }
}

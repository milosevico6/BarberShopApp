using BarberBook.Api.Common;
using BarberBook.Api.Domain;
using FluentValidation;

namespace BarberBook.Api.Features.Barbers;

/// <summary>Email i telefon se popunjavaju samo za admina (javno se ne prikazuju).</summary>
public sealed record BarberDto(
    Guid Id,
    string FirstName,
    string LastName,
    string? Bio,
    string? PhotoUrl,
    IReadOnlyList<Guid> ServiceIds,
    bool IsActive,
    string? Email,
    string? Phone)
{
    public static BarberDto From(Barber b, bool includeContact) => new(
        b.Id,
        b.User.FirstName,
        b.User.LastName,
        b.Bio,
        b.PhotoUrl,
        b.Services.Select(s => s.ServiceId).ToList(),
        b.IsActive,
        includeContact ? b.User.Email : null,
        includeContact ? b.User.Phone : null);
}

public sealed record CreateBarberRequest(
    string FirstName,
    string LastName,
    string Email,
    string Phone,
    string Password,
    string? Bio,
    string? PhotoUrl,
    List<Guid>? ServiceIds);

public sealed record UpdateBarberRequest(
    string FirstName,
    string LastName,
    string Phone,
    string? Bio,
    string? PhotoUrl,
    List<Guid>? ServiceIds,
    bool? IsActive);

public sealed record WorkingHoursDto(DayOfWeek DayOfWeek, TimeOnly StartTime, TimeOnly EndTime, bool IsWorking);

public sealed record TimeOffDto(Guid Id, DateTime StartsAt, DateTime EndsAt, string? Reason);

public sealed record CreateTimeOffRequest(DateTime StartsAt, DateTime EndsAt, string? Reason);

public sealed class CreateBarberRequestValidator : AbstractValidator<CreateBarberRequest>
{
    public CreateBarberRequestValidator()
    {
        RuleLevelCascadeMode = CascadeMode.Stop;

        RuleFor(x => x.FirstName)
            .NotEmpty().WithMessage("Ime je obavezno.")
            .MaximumLength(100).WithMessage("Ime može imati najviše 100 karaktera.");

        RuleFor(x => x.LastName)
            .NotEmpty().WithMessage("Prezime je obavezno.")
            .MaximumLength(100).WithMessage("Prezime može imati najviše 100 karaktera.");

        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email je obavezan.")
            .MaximumLength(256).WithMessage("Email može imati najviše 256 karaktera.")
            .EmailAddress().WithMessage("Email adresa nije ispravna.");

        RuleFor(x => x.Phone)
            .NotEmpty().WithMessage("Telefon je obavezan.")
            .Matches(ValidationPatterns.Phone).WithMessage("Telefon nije ispravan (npr. +381 64 123 4567).");

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Lozinka je obavezna.")
            .MinimumLength(8).WithMessage("Lozinka mora imati najmanje 8 karaktera.")
            .MaximumLength(100).WithMessage("Lozinka može imati najviše 100 karaktera.")
            .Matches("[A-Za-z]").WithMessage("Lozinka mora sadržati bar jedno slovo.")
            .Matches("[0-9]").WithMessage("Lozinka mora sadržati bar jednu cifru.");

        RuleFor(x => x.Bio).MaximumLength(1000).WithMessage("Opis može imati najviše 1000 karaktera.");
        RuleFor(x => x.PhotoUrl).MaximumLength(500).WithMessage("Adresa slike može imati najviše 500 karaktera.");
    }
}

public sealed class UpdateBarberRequestValidator : AbstractValidator<UpdateBarberRequest>
{
    public UpdateBarberRequestValidator()
    {
        RuleLevelCascadeMode = CascadeMode.Stop;

        RuleFor(x => x.FirstName)
            .NotEmpty().WithMessage("Ime je obavezno.")
            .MaximumLength(100).WithMessage("Ime može imati najviše 100 karaktera.");

        RuleFor(x => x.LastName)
            .NotEmpty().WithMessage("Prezime je obavezno.")
            .MaximumLength(100).WithMessage("Prezime može imati najviše 100 karaktera.");

        RuleFor(x => x.Phone)
            .NotEmpty().WithMessage("Telefon je obavezan.")
            .Matches(ValidationPatterns.Phone).WithMessage("Telefon nije ispravan (npr. +381 64 123 4567).");

        RuleFor(x => x.Bio).MaximumLength(1000).WithMessage("Opis može imati najviše 1000 karaktera.");
        RuleFor(x => x.PhotoUrl).MaximumLength(500).WithMessage("Adresa slike može imati najviše 500 karaktera.");
    }
}

public sealed class CreateTimeOffRequestValidator : AbstractValidator<CreateTimeOffRequest>
{
    public CreateTimeOffRequestValidator()
    {
        RuleLevelCascadeMode = CascadeMode.Stop;

        RuleFor(x => x.StartsAt).NotEmpty().WithMessage("Početak je obavezan.");
        RuleFor(x => x.EndsAt)
            .NotEmpty().WithMessage("Kraj je obavezan.")
            .GreaterThan(x => x.StartsAt).WithMessage("Kraj mora biti posle početka.");
        RuleFor(x => x.Reason).MaximumLength(200).WithMessage("Razlog može imati najviše 200 karaktera.");
    }
}

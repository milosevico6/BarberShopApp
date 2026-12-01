using BarberBook.Api.Common;
using FluentValidation;

namespace BarberBook.Api.Features.Salons;

public sealed class UpdateSalonRequestValidator : AbstractValidator<UpdateSalonRequest>
{
    private static readonly int[] AllowedSlotIntervals = [5, 10, 15, 20, 30, 60];

    public UpdateSalonRequestValidator()
    {
        RuleLevelCascadeMode = CascadeMode.Stop;

        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Naziv je obavezan.")
            .MaximumLength(150).WithMessage("Naziv može imati najviše 150 karaktera.");

        RuleFor(x => x.Address)
            .NotEmpty().WithMessage("Adresa je obavezna.")
            .MaximumLength(250).WithMessage("Adresa može imati najviše 250 karaktera.");

        RuleFor(x => x.Phone)
            .NotEmpty().WithMessage("Telefon je obavezan.")
            .Matches(ValidationPatterns.Phone).WithMessage("Telefon nije ispravan (npr. +381 21 123 4567).");

        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email je obavezan.")
            .MaximumLength(256).WithMessage("Email može imati najviše 256 karaktera.")
            .EmailAddress().WithMessage("Email adresa nije ispravna.");

        RuleFor(x => x.Description)
            .MaximumLength(2000).WithMessage("Opis može imati najviše 2000 karaktera.");

        RuleFor(x => x.WorkingHours)
            .NotNull().WithMessage("Radno vreme je obavezno.")
            .Must(h => h.Count == 7 && h.Select(d => d.DayOfWeek).Distinct().Count() == 7)
                .WithMessage("Radno vreme mora sadržati svih 7 dana, svaki tačno jednom.")
            .Must(h => h.All(d => !d.IsOpen || d.StartTime < d.EndTime))
                .WithMessage("Za radne dane kraj mora biti posle početka.");

        RuleFor(x => x.Settings).NotNull().WithMessage("Podešavanja su obavezna.");

        When(x => x.Settings is not null, () =>
        {
            RuleFor(x => x.Settings.SlotIntervalMinutes)
                .Must(v => AllowedSlotIntervals.Contains(v))
                .WithMessage("Interval slotova može biti 5, 10, 15, 20, 30 ili 60 minuta.");

            RuleFor(x => x.Settings.MinBookingNoticeMinutes)
                .InclusiveBetween(0, 10080).WithMessage("Najkraći rok za zakazivanje mora biti između 0 i 10080 minuta.");

            RuleFor(x => x.Settings.MaxBookingDaysAhead)
                .InclusiveBetween(1, 365).WithMessage("Zakazivanje unapred mora biti između 1 i 365 dana.");

            RuleFor(x => x.Settings.CancellationDeadlineHours)
                .InclusiveBetween(0, 168).WithMessage("Rok za otkazivanje mora biti između 0 i 168 sati.");

            RuleFor(x => x.Settings.MaxActiveAppointmentsPerClient)
                .InclusiveBetween(1, 50).WithMessage("Broj aktivnih termina po klijentu mora biti između 1 i 50.");
        });
    }
}

public sealed class AddClosedDayRequestValidator : AbstractValidator<AddClosedDayRequest>
{
    public AddClosedDayRequestValidator()
    {
        RuleFor(x => x.Date).NotEmpty().WithMessage("Datum je obavezan.");
        RuleFor(x => x.Reason).MaximumLength(200).WithMessage("Razlog može imati najviše 200 karaktera.");
    }
}

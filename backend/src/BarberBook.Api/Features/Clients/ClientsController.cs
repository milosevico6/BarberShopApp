using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using BarberBook.Api.Features.Auth;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Clients;

public sealed record ClientDto(Guid Id, string FirstName, string LastName, string Phone, string? Email)
{
    public static ClientDto From(User u) => new(
        u.Id, u.FirstName, u.LastName, u.Phone,
        u.Email.EndsWith(ClientsController.PlaceholderEmailDomain, StringComparison.Ordinal) ? null : u.Email);
}

public sealed record CreateClientRequest(string FirstName, string LastName, string Phone, string? Email);

public sealed class CreateClientRequestValidator : AbstractValidator<CreateClientRequest>
{
    public CreateClientRequestValidator()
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

        RuleFor(x => x.Email)
            .MaximumLength(256).WithMessage("Email može imati najviše 256 karaktera.")
            .EmailAddress().WithMessage("Email adresa nije ispravna.")
            .When(x => !string.IsNullOrWhiteSpace(x.Email));
    }
}

/// <summary>Klijenti za ručno zakazivanje (telefonski poziv). Samo admin.</summary>
[ApiController]
[Route("api/clients")]
[Authorize(Roles = Roles.Admin)]
public sealed class ClientsController(AppDbContext db) : ControllerBase
{
    /// <summary>Klijenti uneti bez emaila dobijaju interni placeholder (email je obavezan i jedinstven u bazi).</summary>
    public const string PlaceholderEmailDomain = "@barberbook.invalid";

    /// <summary>Pretraga po imenu, prezimenu, telefonu ili emailu (najviše 20 rezultata).</summary>
    [HttpGet]
    public async Task<ActionResult<List<ClientDto>>> Search([FromQuery] string? search, CancellationToken ct)
    {
        var query = db.Users.AsNoTracking().Where(u => u.Role == UserRole.Client && u.IsActive);

        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(u =>
                u.FirstName.Contains(term) || u.LastName.Contains(term)
                || (u.FirstName + " " + u.LastName).Contains(term)
                || u.Phone.Contains(term) || u.Email.Contains(term));
        }

        var users = await query.OrderBy(u => u.FirstName).ThenBy(u => u.LastName).Take(20).ToListAsync(ct);
        return users.Select(ClientDto.From).ToList();
    }

    /// <summary>
    /// Unos klijenta koji je zakazao telefonom. Nalog nema lozinku, pa prijava nije moguća
    /// dok se klijent sam ne registruje (drugim emailom).
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<ClientDto>> Create(CreateClientRequest request, CancellationToken ct)
    {
        string email;
        if (string.IsNullOrWhiteSpace(request.Email))
        {
            email = $"bez-emaila-{Guid.NewGuid():N}{PlaceholderEmailDomain}";
        }
        else
        {
            email = AuthService.NormalizeEmail(request.Email);
            if (await db.Users.AnyAsync(u => u.Email == email, ct))
                throw AppException.Conflict("email-taken", "Email je već registrovan",
                    "Klijent sa ovom email adresom već postoji. Pronađite ga pretragom.");
        }

        var user = new User
        {
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Email = email,
            Phone = request.Phone.Trim(),
            Role = UserRole.Client,
            PasswordHash = string.Empty, // bez lozinke → prijava uvek odbijena
        };

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        return Created($"/api/clients/{user.Id}", ClientDto.From(user));
    }
}

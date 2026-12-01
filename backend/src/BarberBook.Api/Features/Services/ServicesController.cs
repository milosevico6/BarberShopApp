using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Services;

public sealed record ServiceDto(Guid Id, string Name, string? Description, int DurationMinutes, decimal Price, bool IsActive)
{
    public static ServiceDto From(Service s) => new(s.Id, s.Name, s.Description, s.DurationMinutes, s.Price, s.IsActive);
}

public sealed record SaveServiceRequest(string Name, string? Description, int DurationMinutes, decimal Price, bool? IsActive);

public sealed class SaveServiceRequestValidator : AbstractValidator<SaveServiceRequest>
{
    public SaveServiceRequestValidator()
    {
        RuleLevelCascadeMode = CascadeMode.Stop;

        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Naziv je obavezan.")
            .MaximumLength(100).WithMessage("Naziv može imati najviše 100 karaktera.");

        RuleFor(x => x.Description)
            .MaximumLength(1000).WithMessage("Opis može imati najviše 1000 karaktera.");

        RuleFor(x => x.DurationMinutes)
            .InclusiveBetween(5, 480).WithMessage("Trajanje mora biti između 5 i 480 minuta.")
            .Must(d => d % 5 == 0).WithMessage("Trajanje mora biti deljivo sa 5 minuta.");

        RuleFor(x => x.Price)
            .InclusiveBetween(0m, 1_000_000m).WithMessage("Cena mora biti između 0 i 1.000.000 RSD.");
    }
}

[ApiController]
[Route("api/services")]
public sealed class ServicesController(AppDbContext db) : ControllerBase
{
    /// <summary>Aktivne usluge. Admin može tražiti i neaktivne (?includeInactive=true).</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<ServiceDto>>> List([FromQuery] bool includeInactive, CancellationToken ct)
    {
        var showAll = includeInactive && User.IsInRole(Roles.Admin);

        var services = await db.Services
            .AsNoTracking()
            .Where(s => showAll || s.IsActive)
            .OrderBy(s => s.Name)
            .ToListAsync(ct);

        return services.Select(ServiceDto.From).ToList();
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ServiceDto>> Create(SaveServiceRequest request, CancellationToken ct)
    {
        var service = new Service();
        Apply(service, request);
        db.Services.Add(service);
        await db.SaveChangesAsync(ct);

        return Created($"/api/services/{service.Id}", ServiceDto.From(service));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ServiceDto>> Update(Guid id, SaveServiceRequest request, CancellationToken ct)
    {
        var service = await db.Services.FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw AppException.NotFound("Usluga ne postoji.");

        Apply(service, request);
        await db.SaveChangesAsync(ct);

        return ServiceDto.From(service);
    }

    /// <summary>Deaktivacija: usluga ostaje u istoriji termina, ali se više ne može zakazati.</summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        var service = await db.Services.FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw AppException.NotFound("Usluga ne postoji.");

        service.IsActive = false;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static void Apply(Service service, SaveServiceRequest request)
    {
        service.Name = request.Name.Trim();
        service.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        service.DurationMinutes = request.DurationMinutes;
        service.Price = request.Price;
        service.IsActive = request.IsActive ?? true;
    }
}

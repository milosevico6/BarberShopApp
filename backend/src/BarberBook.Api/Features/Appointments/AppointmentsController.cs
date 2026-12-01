using BarberBook.Api.Common;
using BarberBook.Api.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BarberBook.Api.Features.Appointments;

[ApiController]
[Route("api/appointments")]
public sealed class AppointmentsController(AppointmentService appointments) : ControllerBase
{
    private const string ClientOrAdmin = Roles.Client + "," + Roles.Admin;

    /// <summary>Zakazivanje. Klijent zakazuje za sebe; admin za klijenta (clientId). 409 ako je slot zauzet.</summary>
    [HttpPost]
    [Authorize(Roles = ClientOrAdmin)]
    public async Task<ActionResult<AppointmentDto>> Create(CreateAppointmentRequest request, CancellationToken ct)
    {
        var dto = await appointments.CreateAsync(request, User.GetUserId(), User.GetRole(), ct);
        return Created($"/api/appointments/{dto.Id}", dto);
    }

    /// <summary>Termini prijavljenog klijenta: scope=upcoming (podrazumevano) ili past.</summary>
    [HttpGet("my")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<List<AppointmentDto>>> My([FromQuery] string? scope, CancellationToken ct) =>
        await appointments.GetMineAsync(User.GetUserId(), upcoming: scope != "past", ct);

    /// <summary>Lista sa filterima. Frizer vidi samo svoje termine. from/to su lokalni datumi salona.</summary>
    [HttpGet]
    [Authorize(Roles = Roles.BarberOrAdmin)]
    public async Task<ActionResult<PagedResult<AppointmentDto>>> List(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] Guid? barberId,
        [FromQuery] AppointmentStatus? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default) =>
        await appointments.ListAsync(from, to, barberId, status, page, pageSize, User.GetUserId(), User.GetRole(), ct);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<AppointmentDto>> Get(Guid id, CancellationToken ct) =>
        await appointments.GetAsync(id, User.GetUserId(), User.GetRole(), ct);

    /// <summary>Otkazivanje. Klijent do roka iz podešavanja salona; frizer i admin uvek.</summary>
    [HttpPost("{id:guid}/cancel")]
    public async Task<ActionResult<AppointmentDto>> Cancel(Guid id, CancelAppointmentRequest? request, CancellationToken ct) =>
        await appointments.CancelAsync(id, request?.Reason, User.GetUserId(), User.GetRole(), ct);

    [HttpPost("{id:guid}/complete")]
    [Authorize(Roles = Roles.BarberOrAdmin)]
    public async Task<ActionResult<AppointmentDto>> Complete(Guid id, CancellationToken ct) =>
        await appointments.CompleteAsync(id, User.GetUserId(), User.GetRole(), ct);

    [HttpPost("{id:guid}/no-show")]
    [Authorize(Roles = Roles.BarberOrAdmin)]
    public async Task<ActionResult<AppointmentDto>> NoShow(Guid id, CancellationToken ct) =>
        await appointments.MarkNoShowAsync(id, User.GetUserId(), User.GetRole(), ct);
}

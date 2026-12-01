using System.Globalization;
using BarberBook.Api.Common;
using BarberBook.Api.Features.Appointments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace BarberBook.Api.Features.Realtime;

/// <summary>
/// Real-time obaveštenja. Javni hub: gosti prate samo promene slotova za dan koji gledaju;
/// prijavljeni frizeri i admini dodatno dobijaju obaveštenja o novim/otkazanim terminima.
/// </summary>
[AllowAnonymous]
public sealed class AppointmentsHub : Hub
{
    public const string Path = "/hubs/appointments";
    public const string AdminsGroup = "admins";

    public static string DayGroup(string date) => $"day:{date}";
    public static string UserGroup(Guid userId) => $"user:{userId}";

    public override async Task OnConnectedAsync()
    {
        var user = Context.User;
        if (user?.Identity?.IsAuthenticated == true)
        {
            if (user.IsInRole(Roles.Admin))
                await Groups.AddToGroupAsync(Context.ConnectionId, AdminsGroup);
            else if (user.IsInRole(Roles.Barber))
                await Groups.AddToGroupAsync(Context.ConnectionId, UserGroup(user.GetUserId()));
        }

        await base.OnConnectedAsync();
    }

    /// <summary>Prati promene slobodnih termina za lokalni datum salona (YYYY-MM-DD).</summary>
    public Task JoinDay(string date) =>
        IsDate(date) ? Groups.AddToGroupAsync(Context.ConnectionId, DayGroup(date)) : Task.CompletedTask;

    public Task LeaveDay(string date) =>
        IsDate(date) ? Groups.RemoveFromGroupAsync(Context.ConnectionId, DayGroup(date)) : Task.CompletedTask;

    private static bool IsDate(string? value) =>
        DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);
}

public sealed record SlotsChangedMessage(string Date, Guid BarberId);

/// <summary>Šalje obaveštenja posle uspešnog upisa u bazu. Greška u slanju ne sme da obori zahtev.</summary>
public sealed class AppointmentNotifier(IHubContext<AppointmentsHub> hub, ILogger<AppointmentNotifier> logger)
{
    public Task CreatedAsync(AppointmentDto appointment, Guid barberUserId, DateOnly localDate) =>
        SendAsync("AppointmentCreated", appointment, barberUserId, localDate);

    public Task CancelledAsync(AppointmentDto appointment, Guid barberUserId, DateOnly localDate) =>
        SendAsync("AppointmentCancelled", appointment, barberUserId, localDate);

    private async Task SendAsync(string method, AppointmentDto appointment, Guid barberUserId, DateOnly localDate)
    {
        try
        {
            var date = localDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

            await hub.Clients.Group(AppointmentsHub.DayGroup(date))
                .SendAsync("SlotsChanged", new SlotsChangedMessage(date, appointment.Barber.Id));

            var staff = new List<string> { AppointmentsHub.AdminsGroup, AppointmentsHub.UserGroup(barberUserId) };
            await hub.Clients.Groups(staff).SendAsync(method, appointment);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Slanje real-time obaveštenja ({Method}) nije uspelo.", method);
        }
    }
}

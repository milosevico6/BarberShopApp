using static BarberBook.Api.Domain.AppointmentStatus;

namespace BarberBook.Api.Domain;

/// <summary>Dozvoljeni prelazi statusa termina (PROJECT_CONTEXT.md, sekcija 5, tačka 10).</summary>
public static class AppointmentStatusRules
{
    private static readonly Dictionary<AppointmentStatus, AppointmentStatus[]> AllowedTransitions = new()
    {
        [Pending] = [Confirmed, Cancelled],
        [Confirmed] = [Cancelled, Completed, NoShow],
    };

    public static bool CanTransition(AppointmentStatus from, AppointmentStatus to) =>
        AllowedTransitions.TryGetValue(from, out var allowed) && allowed.Contains(to);

    /// <summary>Termini koji zauzimaju slot (ulaze u proveru preklapanja).</summary>
    public static bool BlocksSlot(AppointmentStatus status) => status is Pending or Confirmed;
}

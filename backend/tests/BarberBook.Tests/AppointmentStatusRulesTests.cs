using BarberBook.Api.Domain;
using static BarberBook.Api.Domain.AppointmentStatus;

namespace BarberBook.Tests;

public class AppointmentStatusRulesTests
{
    [Theory]
    [InlineData(Pending, Confirmed)]
    [InlineData(Pending, Cancelled)]
    [InlineData(Confirmed, Cancelled)]
    [InlineData(Confirmed, Completed)]
    [InlineData(Confirmed, NoShow)]
    public void Allowed_transitions_are_permitted(AppointmentStatus from, AppointmentStatus to) =>
        Assert.True(AppointmentStatusRules.CanTransition(from, to));

    [Theory]
    [InlineData(Pending, Completed)]
    [InlineData(Pending, NoShow)]
    [InlineData(Confirmed, Pending)]
    [InlineData(Cancelled, Confirmed)]
    [InlineData(Completed, Cancelled)]
    [InlineData(NoShow, Completed)]
    [InlineData(Confirmed, Confirmed)]
    public void Other_transitions_are_rejected(AppointmentStatus from, AppointmentStatus to) =>
        Assert.False(AppointmentStatusRules.CanTransition(from, to));

    [Theory]
    [InlineData(Pending, true)]
    [InlineData(Confirmed, true)]
    [InlineData(Cancelled, false)]
    [InlineData(Completed, false)]
    [InlineData(NoShow, false)]
    public void Only_pending_and_confirmed_block_a_slot(AppointmentStatus status, bool expected) =>
        Assert.Equal(expected, AppointmentStatusRules.BlocksSlot(status));
}

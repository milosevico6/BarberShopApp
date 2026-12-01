namespace BarberBook.Api.Domain;

public enum UserRole
{
    Client,
    Barber,
    Admin
}

public enum AppointmentStatus
{
    Pending,
    Confirmed,
    Cancelled,
    Completed,
    NoShow
}

public enum CancelledBy
{
    Client,
    Barber,
    Admin
}

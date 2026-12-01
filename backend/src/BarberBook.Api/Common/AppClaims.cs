using System.Security.Claims;
using BarberBook.Api.Domain;

namespace BarberBook.Api.Common;

/// <summary>Imena claimova u JWT-u (bez mapiranja na duge Microsoft URI-je).</summary>
public static class AppClaims
{
    public const string Subject = "sub";
    public const string Email = "email";
    public const string Role = "role";
    public const string Name = "name";
}

/// <summary>Nazivi uloga za [Authorize(Roles = ...)].</summary>
public static class Roles
{
    public const string Client = nameof(UserRole.Client);
    public const string Barber = nameof(UserRole.Barber);
    public const string Admin = nameof(UserRole.Admin);

    public const string BarberOrAdmin = Barber + "," + Admin;
}

public static class ClaimsPrincipalExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal principal) =>
        Guid.TryParse(principal.FindFirstValue(AppClaims.Subject), out var id)
            ? id
            : throw new AppException(StatusCodes.Status401Unauthorized, "unauthorized", "Niste prijavljeni");

    public static UserRole GetRole(this ClaimsPrincipal principal) =>
        Enum.TryParse<UserRole>(principal.FindFirstValue(AppClaims.Role), out var role)
            ? role
            : throw new AppException(StatusCodes.Status401Unauthorized, "unauthorized", "Niste prijavljeni");
}

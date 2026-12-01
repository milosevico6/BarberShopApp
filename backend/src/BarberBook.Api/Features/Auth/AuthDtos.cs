using BarberBook.Api.Domain;

namespace BarberBook.Api.Features.Auth;

public sealed record RegisterRequest(string FirstName, string LastName, string Email, string Phone, string Password);

public sealed record LoginRequest(string Email, string Password);

public sealed record UpdateProfileRequest(string FirstName, string LastName, string Phone);

public sealed record AuthResponse(string AccessToken, DateTime ExpiresAt, UserDto User);

public sealed record UserDto(Guid Id, string FirstName, string LastName, string Email, string Phone, UserRole Role)
{
    public static UserDto From(User u) => new(u.Id, u.FirstName, u.LastName, u.Email, u.Phone, u.Role);
}

/// <summary>Interni rezultat: odgovor za klijenta + refresh token koji ide u cookie.</summary>
public sealed record AuthResult(AuthResponse Response, string RefreshToken, DateTime RefreshTokenExpiresAt);

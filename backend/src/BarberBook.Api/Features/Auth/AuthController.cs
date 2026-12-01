using BarberBook.Api.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BarberBook.Api.Features.Auth;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(AuthService auth) : ControllerBase
{
    /// <summary>Registracija klijenta. Odmah ga i prijavljuje.</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthSetup.AuthRateLimitPolicy)]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request, CancellationToken ct)
    {
        var result = await auth.RegisterAsync(request, ct);
        RefreshTokenCookie.Set(Response, result.RefreshToken, result.RefreshTokenExpiresAt);
        return result.Response;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthSetup.AuthRateLimitPolicy)]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request, CancellationToken ct)
    {
        var result = await auth.LoginAsync(request, ct);
        RefreshTokenCookie.Set(Response, result.RefreshToken, result.RefreshTokenExpiresAt);
        return result.Response;
    }

    /// <summary>Novi access token na osnovu refresh cookie-ja (rotira i cookie).</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthSetup.AuthRateLimitPolicy)]
    public async Task<ActionResult<AuthResponse>> Refresh(CancellationToken ct)
    {
        var result = await auth.RefreshAsync(RefreshTokenCookie.Read(Request), ct);

        if (result is null)
        {
            // Ne bacamo izuzetak: exception handler bi obrisao Set-Cookie zaglavlje.
            RefreshTokenCookie.Delete(Response);
            return Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                type: ErrorTypes.Base + "invalid-refresh-token",
                title: "Sesija je istekla",
                detail: "Prijavite se ponovo.");
        }

        RefreshTokenCookie.Set(Response, result.RefreshToken, result.RefreshTokenExpiresAt);
        return result.Response;
    }

    /// <summary>
    /// Opoziva refresh token iz cookie-ja i briše cookie. Javno, da bi odjava radila
    /// i kada je access token već istekao.
    /// </summary>
    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        await auth.LogoutAsync(RefreshTokenCookie.Read(Request), ct);
        RefreshTokenCookie.Delete(Response);
        return NoContent();
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserDto>> Me(CancellationToken ct) =>
        await auth.GetCurrentUserAsync(User.GetUserId(), ct);

    /// <summary>Izmena profila (ime, prezime, telefon). Email se ne menja.</summary>
    [HttpPut("me")]
    [Authorize]
    public async Task<ActionResult<UserDto>> UpdateMe(UpdateProfileRequest request, CancellationToken ct) =>
        await auth.UpdateProfileAsync(User.GetUserId(), request, ct);
}

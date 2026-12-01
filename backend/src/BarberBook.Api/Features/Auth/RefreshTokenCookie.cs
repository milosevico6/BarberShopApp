namespace BarberBook.Api.Features.Auth;

/// <summary>
/// Refresh token živi samo u HttpOnly cookie-ju, dostupnom isključivo /api/auth/* rutama.
/// </summary>
public static class RefreshTokenCookie
{
    public const string Name = "bb_refresh";
    private const string CookiePath = "/api/auth";

    public static void Set(HttpResponse response, string token, DateTime expiresAtUtc) =>
        response.Cookies.Append(Name, token, CreateOptions(new DateTimeOffset(expiresAtUtc, TimeSpan.Zero)));

    public static string? Read(HttpRequest request) =>
        request.Cookies.TryGetValue(Name, out var value) && !string.IsNullOrEmpty(value) ? value : null;

    public static void Delete(HttpResponse response) =>
        response.Cookies.Delete(Name, CreateOptions(expires: null));

    private static CookieOptions CreateOptions(DateTimeOffset? expires) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = CookiePath,
        Expires = expires,
        IsEssential = true,
    };
}

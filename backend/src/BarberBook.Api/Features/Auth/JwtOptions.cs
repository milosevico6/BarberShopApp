namespace BarberBook.Api.Features.Auth;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "BarberBook";
    public string Audience { get; set; } = "BarberBook";

    /// <summary>HMAC-SHA256 ključ, najmanje 32 bajta. U produkciji iz env varijable / secrets, nikad iz repozitorijuma.</summary>
    public string SigningKey { get; set; } = string.Empty;

    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
}

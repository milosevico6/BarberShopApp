using BarberBook.Api.Common;
using BarberBook.Api.Domain;
using BarberBook.Api.Features.Auth;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;

namespace BarberBook.Tests;

public class TokenServiceTests
{
    private static readonly JwtOptions Jwt = new()
    {
        Issuer = "BarberBook",
        Audience = "BarberBook",
        SigningKey = "test-signing-key-that-is-long-enough-1234567890",
        AccessTokenMinutes = 15,
        RefreshTokenDays = 7,
    };

    private static TokenService CreateService(TimeProvider? time = null) =>
        new(Options.Create(Jwt), time ?? TimeProvider.System);

    private static User CreateUser() => new()
    {
        Id = Guid.NewGuid(),
        FirstName = "Petar",
        LastName = "Petrović",
        Email = "petar@example.com",
        Role = UserRole.Admin,
    };

    [Fact]
    public async Task Access_token_is_valid_and_contains_expected_claims()
    {
        var user = CreateUser();
        var (token, _) = CreateService().CreateAccessToken(user);

        var result = await new JsonWebTokenHandler().ValidateTokenAsync(token, TokenService.CreateValidationParameters(Jwt));

        Assert.True(result.IsValid, result.Exception?.Message);
        Assert.Equal(user.Id.ToString(), result.Claims[AppClaims.Subject]);
        Assert.Equal("petar@example.com", result.Claims[AppClaims.Email]);
        Assert.Equal("Admin", result.Claims[AppClaims.Role]);
        Assert.Equal("Petar Petrović", result.Claims[AppClaims.Name]);
    }

    [Fact]
    public async Task Access_token_signed_with_other_key_is_rejected()
    {
        var (token, _) = CreateService().CreateAccessToken(CreateUser());
        var otherKey = new JwtOptions { Issuer = Jwt.Issuer, Audience = Jwt.Audience, SigningKey = "some-completely-different-signing-key-0987654321" };

        var result = await new JsonWebTokenHandler().ValidateTokenAsync(token, TokenService.CreateValidationParameters(otherKey));

        Assert.False(result.IsValid);
    }

    [Fact]
    public void Access_token_expires_after_configured_minutes()
    {
        var now = new DateTimeOffset(2026, 10, 20, 8, 0, 0, TimeSpan.Zero);
        var (_, expiresAt) = CreateService(new FixedTimeProvider(now)).CreateAccessToken(CreateUser());

        Assert.Equal(now.UtcDateTime.AddMinutes(15), expiresAt);
        Assert.Equal(DateTimeKind.Utc, expiresAt.Kind);
    }

    [Fact]
    public void Refresh_tokens_are_random_and_hash_matches()
    {
        var service = CreateService();
        var first = service.CreateRefreshToken();
        var second = service.CreateRefreshToken();

        Assert.NotEqual(first.RawToken, second.RawToken);
        Assert.Equal(TokenService.HashRefreshToken(first.RawToken), first.Hash);
        Assert.Equal(64, first.Hash.Length); // SHA-256 u hex zapisu
        Assert.DoesNotContain(first.RawToken, first.Hash);
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}

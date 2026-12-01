using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Features.Auth;

public sealed class AuthService(AppDbContext db, TokenService tokens, TimeProvider time, ILogger<AuthService> logger)
{
    private static readonly PasswordHasher<User> Hasher = new();

    /// <summary>
    /// Ako se već rotiran token ponovo pošalje u ovom roku, to je verovatno dupli zahtev
    /// (npr. dva taba ili React StrictMode), pa samo odbijamo zahtev.
    /// Kasnija ponovna upotreba izgleda kao krađa tokena → opozivamo sve sesije korisnika.
    /// </summary>
    private static readonly TimeSpan ReuseGracePeriod = TimeSpan.FromSeconds(30);

    /// <summary>Hash za nepostojeći nalog, da odgovor traje isto kao za pogrešnu lozinku.</summary>
    private static readonly string DummyPasswordHash = Hasher.HashPassword(new User(), "dummy-password-for-timing");

    public async Task<AuthResult> RegisterAsync(RegisterRequest request, CancellationToken ct)
    {
        var email = NormalizeEmail(request.Email);

        if (await db.Users.AnyAsync(u => u.Email == email, ct))
            throw EmailTaken();

        var user = new User
        {
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Email = email,
            Phone = request.Phone.Trim(),
            Role = UserRole.Client,
        };
        user.PasswordHash = Hasher.HashPassword(user, request.Password);
        db.Users.Add(user);

        var result = IssueTokens(user, out _);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2601 or 2627 })
        {
            // Istovremena registracija sa istim emailom.
            throw EmailTaken();
        }

        return result;
    }

    public async Task<AuthResult> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        var email = NormalizeEmail(request.Email);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, ct);

        if (user is null)
        {
            Hasher.VerifyHashedPassword(new User(), DummyPasswordHash, request.Password);
            throw InvalidCredentials();
        }

        var verification = Hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (verification == PasswordVerificationResult.Failed)
            throw InvalidCredentials();

        if (!user.IsActive)
            throw new AppException(StatusCodes.Status403Forbidden, "account-disabled",
                "Nalog je deaktiviran", "Vaš nalog je deaktiviran. Obratite se salonu.");

        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
            user.PasswordHash = Hasher.HashPassword(user, request.Password);

        var result = IssueTokens(user, out _);
        await db.SaveChangesAsync(ct);
        return result;
    }

    /// <summary>Rotira refresh token. Vraća null ako token nije važeći (kontroler tada briše cookie i vraća 401).</summary>
    public async Task<AuthResult?> RefreshAsync(string? rawToken, CancellationToken ct)
    {
        if (rawToken is null)
            return null;

        var hash = TokenService.HashRefreshToken(rawToken);
        var stored = await db.RefreshTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (stored is null)
            return null;

        var now = time.GetUtcNow().UtcDateTime;

        if (stored.RevokedAt is { } revokedAt)
        {
            var isSuspiciousReuse = stored.ReplacedByTokenId is not null && now - revokedAt > ReuseGracePeriod;
            if (isSuspiciousReuse)
            {
                logger.LogWarning("Ponovljena upotreba rotiranog refresh tokena za korisnika {UserId}. Opozivam sve sesije.", stored.UserId);
                await RevokeAllForUserAsync(stored.UserId, now, ct);
            }
            return null;
        }

        if (stored.ExpiresAt <= now || !stored.User.IsActive)
            return null;

        var result = IssueTokens(stored.User, out var replacement);
        stored.RevokedAt = now;
        stored.ReplacedByTokenId = replacement.Id;

        await db.SaveChangesAsync(ct);
        return result;
    }

    public async Task LogoutAsync(string? rawToken, CancellationToken ct)
    {
        if (rawToken is null)
            return;

        var hash = TokenService.HashRefreshToken(rawToken);
        var now = time.GetUtcNow().UtcDateTime;

        await db.RefreshTokens
            .Where(t => t.TokenHash == hash && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), ct);
    }

    public async Task<UserDto> GetCurrentUserAsync(Guid userId, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, ct)
            ?? throw new AppException(StatusCodes.Status401Unauthorized, "unauthorized", "Niste prijavljeni");

        return UserDto.From(user);
    }

    public async Task<UserDto> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, ct)
            ?? throw new AppException(StatusCodes.Status401Unauthorized, "unauthorized", "Niste prijavljeni");

        user.FirstName = request.FirstName.Trim();
        user.LastName = request.LastName.Trim();
        user.Phone = request.Phone.Trim();

        await db.SaveChangesAsync(ct);
        return UserDto.From(user);
    }

    private AuthResult IssueTokens(User user, out RefreshToken refreshToken)
    {
        var (accessToken, accessExpiresAt) = tokens.CreateAccessToken(user);
        var (rawRefresh, refreshHash, refreshExpiresAt) = tokens.CreateRefreshToken();

        refreshToken = new RefreshToken
        {
            User = user,
            TokenHash = refreshHash,
            ExpiresAt = refreshExpiresAt,
            CreatedAt = time.GetUtcNow().UtcDateTime,
        };
        db.RefreshTokens.Add(refreshToken); // EF ovde dodeljuje Id

        return new AuthResult(
            new AuthResponse(accessToken, accessExpiresAt, UserDto.From(user)),
            rawRefresh,
            refreshExpiresAt);
    }

    private Task RevokeAllForUserAsync(Guid userId, DateTime now, CancellationToken ct) =>
        db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), ct);

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    private static AppException EmailTaken() =>
        AppException.Conflict("email-taken", "Email je već registrovan",
            "Nalog sa ovom email adresom već postoji. Prijavite se ili koristite drugu adresu.");

    private static AppException InvalidCredentials() =>
        new(StatusCodes.Status401Unauthorized, "invalid-credentials",
            "Pogrešan email ili lozinka", "Proverite podatke i pokušajte ponovo.");
}

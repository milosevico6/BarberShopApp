namespace BarberBook.Api.Common;

/// <summary>Odgovor za liste sa paginacijom: { items, page, pageSize, totalCount }.</summary>
public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount);

public static class ValidationPatterns
{
    /// <summary>Isti obrazac kao pri registraciji (npr. +381 64 123 4567).</summary>
    public const string Phone = @"^\+?[0-9][0-9 /()-]{5,28}$";
}

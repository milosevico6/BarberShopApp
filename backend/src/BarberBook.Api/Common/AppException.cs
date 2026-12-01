using Microsoft.AspNetCore.Mvc;

namespace BarberBook.Api.Common;

public static class ErrorTypes
{
    public const string Base = "https://barberbook/errors/";
}

/// <summary>
/// Očekivana poslovna greška. Pretvara se u ProblemDetails (RFC 9457) u <see cref="AppExceptionHandler"/>.
/// Title i Detail su na srpskom jer se mogu prikazati korisniku.
/// </summary>
public class AppException(
    int statusCode,
    string errorCode,
    string title,
    string? detail = null,
    IDictionary<string, string[]>? errors = null) : Exception(detail ?? title)
{
    public int StatusCode { get; } = statusCode;

    /// <summary>Kratak kod greške, postaje deo "type" URL-a (npr. "slot-taken").</summary>
    public string ErrorCode { get; } = errorCode;

    public string Title { get; } = title;
    public string? Detail { get; } = detail;
    public IDictionary<string, string[]>? Errors { get; } = errors;

    public static AppException NotFound(string detail) =>
        new(StatusCodes.Status404NotFound, "not-found", "Traženi resurs ne postoji", detail);

    public static AppException Forbidden(string? detail = null) =>
        new(StatusCodes.Status403Forbidden, "forbidden", "Nemate pravo pristupa", detail);

    public static AppException Conflict(string errorCode, string title, string? detail = null) =>
        new(StatusCodes.Status409Conflict, errorCode, title, detail);

    public static AppException BadRequest(string errorCode, string title, string? detail = null, IDictionary<string, string[]>? errors = null) =>
        new(StatusCodes.Status400BadRequest, errorCode, title, detail, errors);

    public ProblemDetails ToProblemDetails()
    {
        ProblemDetails problem = Errors is { Count: > 0 }
            ? new ValidationProblemDetails(Errors)
            : new ProblemDetails();

        problem.Status = StatusCode;
        problem.Type = ErrorTypes.Base + ErrorCode;
        problem.Title = Title;
        problem.Detail = Detail;
        return problem;
    }
}

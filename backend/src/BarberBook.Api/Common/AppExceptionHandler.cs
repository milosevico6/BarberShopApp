using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Common;

/// <summary>
/// Pretvara očekivane izuzetke u ProblemDetails. Sve ostalo (return false) ide na
/// podrazumevani handler koji vraća 500 kao ProblemDetails i loguje grešku.
/// </summary>
public sealed class AppExceptionHandler(IProblemDetailsService problemDetailsService) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        ProblemDetails? problem = exception switch
        {
            AppException app => app.ToProblemDetails(),
            DbUpdateConcurrencyException => new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Type = ErrorTypes.Base + "concurrency",
                Title = "Podaci su u međuvremenu izmenjeni",
                Detail = "Neko je u međuvremenu izmenio ove podatke. Osvežite stranicu i pokušajte ponovo.",
            },
            _ => null,
        };

        if (problem is null)
            return false;

        httpContext.Response.StatusCode = problem.Status ?? StatusCodes.Status500InternalServerError;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = problem,
            Exception = exception,
        });
    }
}

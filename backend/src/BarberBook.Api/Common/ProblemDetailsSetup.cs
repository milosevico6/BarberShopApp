using System.Diagnostics;
using Microsoft.AspNetCore.Http;

namespace BarberBook.Api.Common;

public static class ProblemDetailsSetup
{
    /// <summary>Srpski naslovi za standardne greške (one koje ne dolaze iz AppException).</summary>
    private static readonly Dictionary<int, string> SerbianTitles = new()
    {
        [400] = "Zahtev nije ispravan",
        [401] = "Niste prijavljeni",
        [403] = "Nemate pravo pristupa",
        [404] = "Traženi resurs ne postoji",
        [405] = "Metod nije dozvoljen",
        [409] = "Konflikt",
        [415] = "Nepodržan format zahteva",
        [429] = "Previše zahteva",
        [500] = "Došlo je do greške na serveru",
    };

    public static IServiceCollection AddBarberBookProblemDetails(this IServiceCollection services)
    {
        services.AddExceptionHandler<AppExceptionHandler>();

        services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
        {
            var problem = context.ProblemDetails;
            var status = problem.Status ?? context.HttpContext.Response.StatusCode;
            var isOurs = problem.Type?.StartsWith(ErrorTypes.Base, StringComparison.Ordinal) == true;

            if (!isOurs)
            {
                if (problem is HttpValidationProblemDetails && status == StatusCodes.Status400BadRequest)
                    problem.Title = "Podaci nisu ispravni";
                else if (SerbianTitles.TryGetValue(status, out var title))
                    problem.Title = title;
            }

            problem.Extensions["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
        });

        return services;
    }
}

using System.Globalization;
using System.Linq.Expressions;
using System.Reflection;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Internal;

namespace BarberBook.Api.Common;

public static class ValidationSetup
{
    public static IServiceCollection AddBarberBookValidation(this IServiceCollection services)
    {
        services.AddValidatorsFromAssemblyContaining<Program>();

        // Ključevi u "errors" moraju biti camelCase, kao polja u JSON-u ("startsAt", ne "StartsAt").
        ValidatorOptions.Global.PropertyNameResolver = CamelCasePropertyNameResolver;

        // Ugrađene poruke na srpskom (latinica); naše poruke ionako pišemo na srpskom.
        ValidatorOptions.Global.LanguageManager.Culture = new CultureInfo("sr-Latn");

        return services;
    }

    private static string CamelCasePropertyNameResolver(Type type, MemberInfo? member, LambdaExpression? expression)
    {
        string? name = null;

        if (expression is not null)
        {
            var chain = PropertyChain.FromExpression(expression);
            if (chain.Count > 0)
                name = chain.ToString();
        }

        name ??= member?.Name;
        if (string.IsNullOrEmpty(name))
            return null!;

        return string.Join('.', name.Split('.').Select(JsonNamingPolicy.CamelCase.ConvertName));
    }
}

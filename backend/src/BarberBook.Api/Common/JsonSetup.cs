using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace BarberBook.Api.Common;

public static class JsonSetup
{
    /// <summary>
    /// Zajednička JSON podešavanja za kontrolere i OpenAPI: camelCase (podrazumevano za web),
    /// enumi kao stringovi, TimeOnly kao "HH:mm".
    /// </summary>
    public static void Configure(JsonSerializerOptions options)
    {
        options.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.Converters.Add(new JsonStringEnumConverter());
        options.Converters.Add(new TimeOnlyHourMinuteConverter());
    }
}

/// <summary>Radno vreme u JSON-u: "09:00" (prihvata i "09:00:00").</summary>
public sealed class TimeOnlyHourMinuteConverter : JsonConverter<TimeOnly>
{
    private static readonly string[] Formats = ["HH:mm", "HH:mm:ss"];

    public override TimeOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var value = reader.GetString();
        if (TimeOnly.TryParseExact(value, Formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var time))
            return time;

        throw new JsonException("Vreme mora biti u formatu HH:mm.");
    }

    public override void Write(Utf8JsonWriter writer, TimeOnly value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value.ToString("HH:mm", CultureInfo.InvariantCulture));
}

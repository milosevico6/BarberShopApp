using BarberBook.Api.Common;
using BarberBook.Api.Data;
using BarberBook.Api.Data.Seed;
using BarberBook.Api.Features.Appointments;
using BarberBook.Api.Features.Availability;
using BarberBook.Api.Features.Realtime;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// --- Baza ------------------------------------------------------------------
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("Default")));

// --- API -------------------------------------------------------------------
builder.Services
    .AddControllers(options =>
    {
        // Ključevi validacionih grešaka po JSON imenima (camelCase).
        options.ModelMetadataDetailsProviders.Add(new SystemTextJsonValidationMetadataProvider());
        // Obavezna polja proverava FluentValidation (sa srpskim porukama), ne ugrađeni [Required].
        options.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true;
        options.Filters.Add<ValidationFilter>();
    })
    .AddJsonOptions(options => JsonSetup.Configure(options.JsonSerializerOptions));

// OpenAPI generator čita ova (minimal API) JSON podešavanja, pa ih postavljamo i ovde.
builder.Services.ConfigureHttpJsonOptions(options => JsonSetup.Configure(options.SerializerOptions));

builder.Services.AddBarberBookValidation();
builder.Services.AddBarberBookProblemDetails();
builder.Services.AddBarberBookAuth(builder.Configuration);
builder.Services.AddScoped<AvailabilityService>();
builder.Services.AddScoped<AppointmentService>();
builder.Services.AddSingleton<AppointmentNotifier>();
builder.Services.AddSignalR()
    .AddJsonProtocol(options => JsonSetup.Configure(options.PayloadSerializerOptions));
builder.Services.AddOpenApi(options => options.AddDocumentTransformer<BearerSecuritySchemeTransformer>());

// U razvoju frontend ide preko Vite proxy-ja (/api -> backend), pa CORS nije potreban.

var app = builder.Build();

// --- Pipeline --------------------------------------------------------------
app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous(); // /openapi/v1.json
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "BarberBook API v1");
        options.DocumentTitle = "BarberBook API";
        options.EnablePersistAuthorization();
    });

    await DbSeeder.SeedAsync(app.Services);
}

app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();
app.MapHub<AppointmentsHub>(AppointmentsHub.Path); // javni hub ([AllowAnonymous]); uloge se čitaju iz tokena

app.Run();

// Omogućava WebApplicationFactory<Program> u integracionim testovima.
public partial class Program { }

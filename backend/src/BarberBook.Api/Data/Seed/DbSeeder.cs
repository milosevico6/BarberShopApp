using System.Globalization;
using BarberBook.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Data.Seed;

/// <summary>
/// Demo podaci za razvoj: 1 salon, 3 frizera, 5 usluga, admin i jedan klijent.
/// Pokreće se samo u Development okruženju, i samo ako je baza ažurna i prazna.
/// </summary>
public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider services, CancellationToken ct = default)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbSeeder");

        try
        {
            if (!db.Database.GetMigrations().Any())
            {
                logger.LogWarning("Nema nijedne migracije. Pokreni: dotnet ef migrations add InitialCreate. Seed preskočen.");
                return;
            }

            var pending = (await db.Database.GetPendingMigrationsAsync(ct)).ToList();
            if (pending.Count > 0)
            {
                logger.LogWarning(
                    "Baza nije ažurna ({Count} migracija na čekanju: {Migrations}). Pokreni: dotnet ef database update. Seed preskočen.",
                    pending.Count, string.Join(", ", pending));
                return;
            }

            if (await db.Salons.AnyAsync(ct))
                return;

            Seed(db, config);
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Seed završen: salon, 3 frizera, 5 usluga, admin i demo klijent.");
        }
        catch (SqlException ex)
        {
            logger.LogError(ex, "Seed nije uspeo: baza nije dostupna. Proveri connection string i da li LocalDB radi.");
        }
    }

    private static void Seed(AppDbContext db, IConfiguration config)
    {
        var hasher = new PasswordHasher<User>();

        User CreateUser(string firstName, string lastName, string email, string phone, UserRole role, string password)
        {
            var user = new User
            {
                FirstName = firstName,
                LastName = lastName,
                Email = email.ToLowerInvariant(),
                Phone = phone,
                Role = role,
            };
            user.PasswordHash = hasher.HashPassword(user, password);
            return user;
        }

        var adminPassword = config["Seed:AdminPassword"] ?? "Admin123!";
        var barberPassword = config["Seed:BarberPassword"] ?? "Barber123!";
        var clientPassword = config["Seed:ClientPassword"] ?? "Klijent123!";

        // --- Salon ---------------------------------------------------------
        var salon = new Salon
        {
            Name = "Berbernica Klasik",
            Address = "Bulevar oslobođenja 12, Novi Sad",
            Phone = "+381 21 123 4567",
            Email = "kontakt@barberbook.local",
            Description = "Klasična berbernica sa modernim pristupom. Šišanje, brijanje britvom i uređivanje brade.",
            TimeZone = "Europe/Belgrade",
            Settings = new SalonSettings(),
        };

        salon.WorkingHours.AddRange(
        [
            SalonDay(DayOfWeek.Monday, "09:00", "20:00"),
            SalonDay(DayOfWeek.Tuesday, "09:00", "20:00"),
            SalonDay(DayOfWeek.Wednesday, "09:00", "20:00"),
            SalonDay(DayOfWeek.Thursday, "09:00", "20:00"),
            SalonDay(DayOfWeek.Friday, "09:00", "20:00"),
            SalonDay(DayOfWeek.Saturday, "09:00", "15:00"),
            SalonDay(DayOfWeek.Sunday, null, null),
        ]);

        salon.ClosedDays.AddRange(
        [
            new SalonClosedDay { Date = new DateOnly(2027, 1, 1), Reason = "Nova godina" },
            new SalonClosedDay { Date = new DateOnly(2027, 1, 2), Reason = "Nova godina" },
            new SalonClosedDay { Date = new DateOnly(2027, 1, 7), Reason = "Božić" },
        ]);

        db.Salons.Add(salon);

        // --- Usluge --------------------------------------------------------
        var haircut = new Service { Name = "Muško šišanje", Description = "Šišanje makazama i mašinicom, pranje i stilizovanje.", DurationMinutes = 30, Price = 1200m };
        var clipper = new Service { Name = "Šišanje mašinicom", Description = "Brzo šišanje mašinicom na jednu ili više dužina.", DurationMinutes = 15, Price = 800m };
        var beard = new Service { Name = "Uređivanje brade", Description = "Oblikovanje i skraćivanje brade, kontura britvom.", DurationMinutes = 15, Price = 700m };
        var shave = new Service { Name = "Brijanje britvom", Description = "Klasično brijanje uz topli peškir.", DurationMinutes = 30, Price = 1000m };
        var combo = new Service { Name = "Šišanje + brada", Description = "Muško šišanje i uređivanje brade.", DurationMinutes = 45, Price = 1800m };

        db.Services.AddRange(haircut, clipper, beard, shave, combo);

        // --- Frizeri -------------------------------------------------------
        var marko = CreateBarber(
            CreateUser("Marko", "Petrović", "marko@barberbook.local", "+381 64 111 1111", UserRole.Barber, barberPassword),
            "Vlasnik i berberin sa 12 godina iskustva. Specijalnost: klasični rezovi i brijanje britvom.",
            [haircut, clipper, beard, shave, combo],
            [
                BarberDay(DayOfWeek.Monday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Tuesday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Wednesday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Thursday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Friday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Saturday, "09:00", "15:00"),
                BarberDay(DayOfWeek.Sunday, null, null),
            ]);

        var nikola = CreateBarber(
            CreateUser("Nikola", "Jovanović", "nikola@barberbook.local", "+381 64 222 2222", UserRole.Barber, barberPassword),
            "Moderni rezovi, fade i uređivanje brade.",
            [haircut, clipper, beard, combo],
            [
                BarberDay(DayOfWeek.Monday, "12:00", "20:00"),
                BarberDay(DayOfWeek.Tuesday, "12:00", "20:00"),
                BarberDay(DayOfWeek.Wednesday, "12:00", "20:00"),
                BarberDay(DayOfWeek.Thursday, "12:00", "20:00"),
                BarberDay(DayOfWeek.Friday, "12:00", "20:00"),
                BarberDay(DayOfWeek.Saturday, null, null),
                BarberDay(DayOfWeek.Sunday, null, null),
            ]);

        var stefan = CreateBarber(
            CreateUser("Stefan", "Ilić", "stefan@barberbook.local", "+381 64 333 3333", UserRole.Barber, barberPassword),
            "Brz i precizan, idealan za redovno održavanje frizure.",
            [haircut, clipper, combo],
            [
                BarberDay(DayOfWeek.Monday, null, null),
                BarberDay(DayOfWeek.Tuesday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Wednesday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Thursday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Friday, "09:00", "17:00"),
                BarberDay(DayOfWeek.Saturday, "09:00", "15:00"),
                BarberDay(DayOfWeek.Sunday, null, null),
            ]);

        db.Barbers.AddRange(marko, nikola, stefan);

        // --- Admin i demo klijent ----------------------------------------
        db.Users.Add(CreateUser("Admin", "Salona", "admin@barberbook.local", "+381 21 123 4567", UserRole.Admin, adminPassword));
        db.Users.Add(CreateUser("Petar", "Klijentović", "klijent@barberbook.local", "+381 65 555 5555", UserRole.Client, clientPassword));
    }

    private static Barber CreateBarber(User user, string bio, Service[] services, BarberWorkingHours[] hours)
    {
        var barber = new Barber { User = user, Bio = bio };
        barber.Services.AddRange(services.Select(s => new BarberService { Service = s }));
        barber.WorkingHours.AddRange(hours);
        return barber;
    }

    private static SalonWorkingHours SalonDay(DayOfWeek day, string? start, string? end) => new()
    {
        DayOfWeek = day,
        StartTime = start is null ? TimeOnly.MinValue : TimeOnly.Parse(start, CultureInfo.InvariantCulture),
        EndTime = end is null ? TimeOnly.MinValue : TimeOnly.Parse(end, CultureInfo.InvariantCulture),
        IsOpen = start is not null,
    };

    private static BarberWorkingHours BarberDay(DayOfWeek day, string? start, string? end) => new()
    {
        DayOfWeek = day,
        StartTime = start is null ? TimeOnly.MinValue : TimeOnly.Parse(start, CultureInfo.InvariantCulture),
        EndTime = end is null ? TimeOnly.MinValue : TimeOnly.Parse(end, CultureInfo.InvariantCulture),
        IsWorking = start is not null,
    };
}

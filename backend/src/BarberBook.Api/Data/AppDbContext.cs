using BarberBook.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace BarberBook.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    public DbSet<Salon> Salons => Set<Salon>();
    public DbSet<SalonSettings> SalonSettings => Set<SalonSettings>();
    public DbSet<SalonWorkingHours> SalonWorkingHours => Set<SalonWorkingHours>();
    public DbSet<SalonClosedDay> SalonClosedDays => Set<SalonClosedDay>();

    public DbSet<Barber> Barbers => Set<Barber>();
    public DbSet<Service> Services => Set<Service>();
    public DbSet<BarberService> BarberServices => Set<BarberService>();
    public DbSet<BarberWorkingHours> BarberWorkingHours => Set<BarberWorkingHours>();
    public DbSet<BarberTimeOff> BarberTimeOff => Set<BarberTimeOff>();

    public DbSet<Appointment> Appointments => Set<Appointment>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        // Sva DateTime polja su UTC: pri čitanju iz baze postavljamo Kind = Utc,
        // da bi JSON imao sufiks "Z".
        UtcDateTimeConverters.ApplyToAllDateTimeProperties(modelBuilder);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        foreach (var entry in ChangeTracker.Entries<Appointment>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAt = now;
                entry.Entity.UpdatedAt = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAt = now;
            }
        }

        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }
}

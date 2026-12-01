using BarberBook.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace BarberBook.Api.Data.Configurations;

public class ServiceConfiguration : IEntityTypeConfiguration<Service>
{
    public void Configure(EntityTypeBuilder<Service> b)
    {
        b.ToTable("Services", t =>
            t.HasCheckConstraint("CK_Services_DurationPositive", "[DurationMinutes] > 0"));
        b.HasKey(s => s.Id);

        b.Property(s => s.Name).HasMaxLength(100).IsRequired();
        b.Property(s => s.Description).HasMaxLength(1000);
        b.Property(s => s.Price).HasPrecision(10, 2);
    }
}

public class AppointmentConfiguration : IEntityTypeConfiguration<Appointment>
{
    public void Configure(EntityTypeBuilder<Appointment> b)
    {
        b.ToTable("Appointments", t =>
            t.HasCheckConstraint("CK_Appointments_EndsAfterStart", "[EndsAt] > [StartsAt]"));
        b.HasKey(a => a.Id);

        b.Property(a => a.Status).HasConversion<string>().HasMaxLength(20);
        b.Property(a => a.CancelledBy).HasConversion<string>().HasMaxLength(20);
        b.Property(a => a.PriceAtBooking).HasPrecision(10, 2);
        b.Property(a => a.Note).HasMaxLength(500);
        b.Property(a => a.CancellationReason).HasMaxLength(500);
        b.Property(a => a.RowVersion).IsRowVersion();

        // Restrict svuda: termini su istorija i ne smeju nestati brisanjem korisnika/frizera/usluge
        // (a SQL Server bi ionako odbio više kaskadnih putanja ka ovoj tabeli).
        b.HasOne(a => a.Client)
            .WithMany()
            .HasForeignKey(a => a.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        b.HasOne(a => a.Barber)
            .WithMany(br => br.Appointments)
            .HasForeignKey(a => a.BarberId)
            .OnDelete(DeleteBehavior.Restrict);

        b.HasOne(a => a.Service)
            .WithMany()
            .HasForeignKey(a => a.ServiceId)
            .OnDelete(DeleteBehavior.Restrict);

        b.HasIndex(a => new { a.BarberId, a.StartsAt });
        b.HasIndex(a => new { a.ClientId, a.StartsAt });
    }
}

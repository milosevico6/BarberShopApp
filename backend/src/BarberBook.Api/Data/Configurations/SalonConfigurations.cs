using BarberBook.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace BarberBook.Api.Data.Configurations;

public class SalonConfiguration : IEntityTypeConfiguration<Salon>
{
    public void Configure(EntityTypeBuilder<Salon> b)
    {
        b.ToTable("Salon");
        b.HasKey(s => s.Id);

        b.Property(s => s.Name).HasMaxLength(150).IsRequired();
        b.Property(s => s.Address).HasMaxLength(250).IsRequired();
        b.Property(s => s.Phone).HasMaxLength(30).IsRequired();
        b.Property(s => s.Email).HasMaxLength(256).IsRequired();
        b.Property(s => s.Description).HasMaxLength(2000);
        b.Property(s => s.TimeZone).HasMaxLength(64).IsRequired();
    }
}

public class SalonSettingsConfiguration : IEntityTypeConfiguration<SalonSettings>
{
    public void Configure(EntityTypeBuilder<SalonSettings> b)
    {
        b.ToTable("SalonSettings");
        b.HasKey(s => s.SalonId);

        b.HasOne(s => s.Salon)
            .WithOne(s => s.Settings)
            .HasForeignKey<SalonSettings>(s => s.SalonId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class SalonWorkingHoursConfiguration : IEntityTypeConfiguration<SalonWorkingHours>
{
    public void Configure(EntityTypeBuilder<SalonWorkingHours> b)
    {
        b.ToTable("SalonWorkingHours");
        b.HasKey(h => h.Id);

        b.Property(h => h.DayOfWeek).HasConversion<string>().HasMaxLength(10);
        b.HasIndex(h => new { h.SalonId, h.DayOfWeek }).IsUnique();

        b.HasOne(h => h.Salon)
            .WithMany(s => s.WorkingHours)
            .HasForeignKey(h => h.SalonId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class SalonClosedDayConfiguration : IEntityTypeConfiguration<SalonClosedDay>
{
    public void Configure(EntityTypeBuilder<SalonClosedDay> b)
    {
        b.ToTable("SalonClosedDays");
        b.HasKey(d => d.Id);

        b.Property(d => d.Reason).HasMaxLength(200);
        b.HasIndex(d => new { d.SalonId, d.Date }).IsUnique();

        b.HasOne(d => d.Salon)
            .WithMany(s => s.ClosedDays)
            .HasForeignKey(d => d.SalonId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

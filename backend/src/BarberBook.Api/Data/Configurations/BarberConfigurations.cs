using BarberBook.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace BarberBook.Api.Data.Configurations;

public class BarberConfiguration : IEntityTypeConfiguration<Barber>
{
    public void Configure(EntityTypeBuilder<Barber> b)
    {
        b.ToTable("Barbers");
        b.HasKey(x => x.Id);

        b.Property(x => x.Bio).HasMaxLength(1000);
        b.Property(x => x.PhotoUrl).HasMaxLength(500);

        b.HasIndex(x => x.UserId).IsUnique();
        b.HasOne(x => x.User)
            .WithOne(u => u.Barber)
            .HasForeignKey<Barber>(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class BarberServiceConfiguration : IEntityTypeConfiguration<BarberService>
{
    public void Configure(EntityTypeBuilder<BarberService> b)
    {
        b.ToTable("BarberServices");
        b.HasKey(x => new { x.BarberId, x.ServiceId });

        b.HasOne(x => x.Barber)
            .WithMany(br => br.Services)
            .HasForeignKey(x => x.BarberId)
            .OnDelete(DeleteBehavior.Cascade);

        b.HasOne(x => x.Service)
            .WithMany(s => s.Barbers)
            .HasForeignKey(x => x.ServiceId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class BarberWorkingHoursConfiguration : IEntityTypeConfiguration<BarberWorkingHours>
{
    public void Configure(EntityTypeBuilder<BarberWorkingHours> b)
    {
        b.ToTable("BarberWorkingHours");
        b.HasKey(x => x.Id);

        b.Property(x => x.DayOfWeek).HasConversion<string>().HasMaxLength(10);
        b.HasIndex(x => new { x.BarberId, x.DayOfWeek }).IsUnique();

        b.HasOne(x => x.Barber)
            .WithMany(br => br.WorkingHours)
            .HasForeignKey(x => x.BarberId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class BarberTimeOffConfiguration : IEntityTypeConfiguration<BarberTimeOff>
{
    public void Configure(EntityTypeBuilder<BarberTimeOff> b)
    {
        b.ToTable("BarberTimeOff", t =>
            t.HasCheckConstraint("CK_BarberTimeOff_EndsAfterStart", "[EndsAt] > [StartsAt]"));
        b.HasKey(x => x.Id);

        b.Property(x => x.Reason).HasMaxLength(200);
        b.HasIndex(x => new { x.BarberId, x.StartsAt });

        b.HasOne(x => x.Barber)
            .WithMany(br => br.TimeOff)
            .HasForeignKey(x => x.BarberId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

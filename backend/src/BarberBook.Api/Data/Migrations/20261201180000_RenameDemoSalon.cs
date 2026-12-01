using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberBook.Api.Data.Migrations
{
    /// <summary>
    /// Samo podaci: demo salon „Berbernica Klasik“ postaje „Barbershop Simba“.
    /// Menja ime samo ako i dalje nosi staro demo ime (ne dira ime koje je admin promenio).
    /// </summary>
    public partial class RenameDemoSalon : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE [Salon] SET [Name] = N'Barbershop Simba' WHERE [Name] = N'Berbernica Klasik';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE [Salon] SET [Name] = N'Berbernica Klasik' WHERE [Name] = N'Barbershop Simba';");
        }
    }
}

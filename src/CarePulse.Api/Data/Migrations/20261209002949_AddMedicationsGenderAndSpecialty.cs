using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CarePulse.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddMedicationsGenderAndSpecialty : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Specialty",
                table: "users",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Gender",
                table: "patients",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GenderDetail",
                table: "patients",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Medications",
                table: "patients",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Specialty",
                table: "users");

            migrationBuilder.DropColumn(
                name: "Gender",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "GenderDetail",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "Medications",
                table: "patients");
        }
    }
}

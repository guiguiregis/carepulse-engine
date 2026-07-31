using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CarePulse.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPatientsTable : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_appointments_users_PatientId",
                table: "appointments");

            migrationBuilder.CreateTable(
                name: "patients",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    FirstName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    LastName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    PhoneNumber = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "date", nullable: true),
                    BloodType = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: true),
                    MedicalNotes = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW() AT TIME ZONE 'UTC'")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_patients", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_patients_Email",
                table: "patients",
                column: "Email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_patients_LastName_FirstName",
                table: "patients",
                columns: new[] { "LastName", "FirstName" });

            // Preserve existing appointment PatientIds by copying Patient-role users into patients.
            migrationBuilder.Sql("""
                INSERT INTO patients ("Id", "FirstName", "LastName", "Email", "CreatedAt")
                SELECT u."Id", u."FirstName", u."LastName", u."Email", u."CreatedAt"
                FROM users u
                WHERE u."Role" = 'Patient'
                ON CONFLICT ("Id") DO NOTHING;
                """);

            // Also copy any appointment patient refs that are not Patient-role users (e.g. Admin).
            migrationBuilder.Sql("""
                INSERT INTO patients ("Id", "FirstName", "LastName", "Email", "CreatedAt")
                SELECT DISTINCT u."Id", u."FirstName", u."LastName", u."Email", u."CreatedAt"
                FROM appointments a
                INNER JOIN users u ON u."Id" = a."PatientId"
                WHERE NOT EXISTS (SELECT 1 FROM patients p WHERE p."Id" = u."Id")
                ON CONFLICT ("Id") DO NOTHING;
                """);

            migrationBuilder.AddForeignKey(
                name: "FK_appointments_patients_PatientId",
                table: "appointments",
                column: "PatientId",
                principalTable: "patients",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_appointments_patients_PatientId",
                table: "appointments");

            migrationBuilder.DropTable(
                name: "patients");

            migrationBuilder.AddForeignKey(
                name: "FK_appointments_users_PatientId",
                table: "appointments",
                column: "PatientId",
                principalTable: "users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}

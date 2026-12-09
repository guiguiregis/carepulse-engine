using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CarePulse.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPatientIntake : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Allergies",
                table: "patients",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "AssignedPractitionerId",
                table: "patients",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EmergencyContactName",
                table: "patients",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EmergencyContactPhone",
                table: "patients",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ProblemCode",
                table: "patients",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ProblemDetail",
                table: "patients",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Sex",
                table: "patients",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "patient_files",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PatientId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClinicId = table.Column<Guid>(type: "uuid", nullable: false),
                    FileName = table.Column<string>(type: "character varying(180)", maxLength: 180, nullable: false),
                    ContentType = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    StoredPath = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    UploadedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_patient_files", x => x.Id);
                    table.ForeignKey(
                        name: "FK_patient_files_patients_PatientId",
                        column: x => x.PatientId,
                        principalTable: "patients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_patients_AssignedPractitionerId",
                table: "patients",
                column: "AssignedPractitionerId");

            migrationBuilder.CreateIndex(
                name: "IX_patient_files_PatientId",
                table: "patient_files",
                column: "PatientId");

            migrationBuilder.AddForeignKey(
                name: "FK_patients_users_AssignedPractitionerId",
                table: "patients",
                column: "AssignedPractitionerId",
                principalTable: "users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_patients_users_AssignedPractitionerId",
                table: "patients");

            migrationBuilder.DropTable(
                name: "patient_files");

            migrationBuilder.DropIndex(
                name: "IX_patients_AssignedPractitionerId",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "Allergies",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "AssignedPractitionerId",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "EmergencyContactName",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "EmergencyContactPhone",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "ProblemCode",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "ProblemDetail",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "Sex",
                table: "patients");
        }
    }
}

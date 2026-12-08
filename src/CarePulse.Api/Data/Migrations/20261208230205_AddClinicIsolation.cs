using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CarePulse.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddClinicIsolation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_patients_Email",
                table: "patients");

            migrationBuilder.AddColumn<Guid>(
                name: "ClinicId",
                table: "users",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "ClinicId",
                table: "patients",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "ClinicId",
                table: "audit_logs",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "ClinicId",
                table: "appointments",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateTable(
                name: "clinics",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW() AT TIME ZONE 'UTC'")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_clinics", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "user_preferences",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Theme = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Language = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    EmailAppointments = table.Column<bool>(type: "boolean", nullable: false),
                    EmailAuditAlerts = table.Column<bool>(type: "boolean", nullable: false),
                    SessionTimeoutMinutes = table.Column<int>(type: "integer", nullable: false),
                    AcknowledgeAuditRetention = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_preferences", x => x.UserId);
                    table.ForeignKey(
                        name: "FK_user_preferences_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_users_ClinicId",
                table: "users",
                column: "ClinicId");

            migrationBuilder.CreateIndex(
                name: "IX_patients_ClinicId",
                table: "patients",
                column: "ClinicId");

            migrationBuilder.CreateIndex(
                name: "IX_patients_ClinicId_Email",
                table: "patients",
                columns: new[] { "ClinicId", "Email" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_audit_logs_ClinicId",
                table: "audit_logs",
                column: "ClinicId");

            migrationBuilder.CreateIndex(
                name: "IX_appointments_ClinicId",
                table: "appointments",
                column: "ClinicId");

            migrationBuilder.CreateIndex(
                name: "IX_clinics_Code",
                table: "clinics",
                column: "Code",
                unique: true);

            migrationBuilder.Sql(
                """
                INSERT INTO clinics ("Id", "Name", "Code", "CreatedAt")
                VALUES ('22222222-2222-2222-2222-222222222222', 'Harbor Health', 'HARBOR', NOW() AT TIME ZONE 'UTC')
                ON CONFLICT ("Id") DO NOTHING;

                UPDATE users SET "ClinicId" = '22222222-2222-2222-2222-222222222222'
                WHERE "ClinicId" = '00000000-0000-0000-0000-000000000000';
                UPDATE patients SET "ClinicId" = '22222222-2222-2222-2222-222222222222'
                WHERE "ClinicId" = '00000000-0000-0000-0000-000000000000';
                UPDATE appointments SET "ClinicId" = '22222222-2222-2222-2222-222222222222'
                WHERE "ClinicId" = '00000000-0000-0000-0000-000000000000';
                UPDATE audit_logs SET "ClinicId" = '22222222-2222-2222-2222-222222222222'
                WHERE "ClinicId" = '00000000-0000-0000-0000-000000000000';
                """);

            migrationBuilder.AddForeignKey(
                name: "FK_appointments_clinics_ClinicId",
                table: "appointments",
                column: "ClinicId",
                principalTable: "clinics",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_patients_clinics_ClinicId",
                table: "patients",
                column: "ClinicId",
                principalTable: "clinics",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_users_clinics_ClinicId",
                table: "users",
                column: "ClinicId",
                principalTable: "clinics",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_appointments_clinics_ClinicId",
                table: "appointments");

            migrationBuilder.DropForeignKey(
                name: "FK_patients_clinics_ClinicId",
                table: "patients");

            migrationBuilder.DropForeignKey(
                name: "FK_users_clinics_ClinicId",
                table: "users");

            migrationBuilder.DropTable(
                name: "clinics");

            migrationBuilder.DropTable(
                name: "user_preferences");

            migrationBuilder.DropIndex(
                name: "IX_users_ClinicId",
                table: "users");

            migrationBuilder.DropIndex(
                name: "IX_patients_ClinicId",
                table: "patients");

            migrationBuilder.DropIndex(
                name: "IX_patients_ClinicId_Email",
                table: "patients");

            migrationBuilder.DropIndex(
                name: "IX_audit_logs_ClinicId",
                table: "audit_logs");

            migrationBuilder.DropIndex(
                name: "IX_appointments_ClinicId",
                table: "appointments");

            migrationBuilder.DropColumn(
                name: "ClinicId",
                table: "users");

            migrationBuilder.DropColumn(
                name: "ClinicId",
                table: "patients");

            migrationBuilder.DropColumn(
                name: "ClinicId",
                table: "audit_logs");

            migrationBuilder.DropColumn(
                name: "ClinicId",
                table: "appointments");

            migrationBuilder.CreateIndex(
                name: "IX_patients_Email",
                table: "patients",
                column: "Email",
                unique: true);
        }
    }
}

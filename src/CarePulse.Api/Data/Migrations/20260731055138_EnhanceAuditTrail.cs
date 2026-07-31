using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CarePulse.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class EnhanceAuditTrail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_audit_logs_users_UserId",
                table: "audit_logs");

            migrationBuilder.RenameColumn(
                name: "IPAddress",
                table: "audit_logs",
                newName: "IpAddress");

            // uuid → text requires an explicit USING cast on PostgreSQL.
            migrationBuilder.Sql("""
                ALTER TABLE audit_logs
                ALTER COLUMN "UserId" TYPE character varying(64)
                USING "UserId"::text;
                """);

            migrationBuilder.AlterColumn<DateTime>(
                name: "Timestamp",
                table: "audit_logs",
                type: "timestamp with time zone",
                nullable: false,
                defaultValueSql: "NOW() AT TIME ZONE 'UTC'",
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone");

            migrationBuilder.AlterColumn<string>(
                name: "Action",
                table: "audit_logs",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64);

            migrationBuilder.Sql("""
                UPDATE audit_logs
                SET "Action" = CASE "Action"
                    WHEN 'Created' THEN 'CREATE'
                    WHEN 'Updated' THEN 'UPDATE'
                    WHEN 'Deleted' THEN 'DELETE'
                    ELSE "Action"
                END;
                """);

            migrationBuilder.AddColumn<string>(
                name: "UserEmail",
                table: "audit_logs",
                type: "character varying(256)",
                maxLength: 256,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_audit_logs_UserEmail",
                table: "audit_logs",
                column: "UserEmail");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_audit_logs_UserEmail",
                table: "audit_logs");

            migrationBuilder.DropColumn(
                name: "UserEmail",
                table: "audit_logs");

            migrationBuilder.RenameColumn(
                name: "IpAddress",
                table: "audit_logs",
                newName: "IPAddress");

            migrationBuilder.Sql("""
                UPDATE audit_logs
                SET "Action" = CASE "Action"
                    WHEN 'CREATE' THEN 'Created'
                    WHEN 'UPDATE' THEN 'Updated'
                    WHEN 'DELETE' THEN 'Deleted'
                    ELSE "Action"
                END;
                """);

            migrationBuilder.Sql("""
                ALTER TABLE audit_logs
                ALTER COLUMN "UserId" TYPE uuid
                USING NULLIF("UserId", '')::uuid;
                """);

            migrationBuilder.AlterColumn<DateTime>(
                name: "Timestamp",
                table: "audit_logs",
                type: "timestamp with time zone",
                nullable: false,
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone",
                oldDefaultValueSql: "NOW() AT TIME ZONE 'UTC'");

            migrationBuilder.AlterColumn<string>(
                name: "Action",
                table: "audit_logs",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(32)",
                oldMaxLength: 32);

            migrationBuilder.AddForeignKey(
                name: "FK_audit_logs_users_UserId",
                table: "audit_logs",
                column: "UserId",
                principalTable: "users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}

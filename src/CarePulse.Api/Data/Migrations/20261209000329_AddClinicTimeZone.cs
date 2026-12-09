using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CarePulse.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddClinicTimeZone : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "TimeZoneId",
                table: "clinics",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "America/New_York");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TimeZoneId",
                table: "clinics");
        }
    }
}

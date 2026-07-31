using CarePulse.Api.Models.Entities;
using CarePulse.Api.Models.Enums;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Data;

/// <summary>
/// Applies pending migrations and seeds a default Admin account for local/dev bootstrap.
/// </summary>
public static class DbSeeder
{
    public const string DefaultAdminEmail = "admin@carepulse.local";
    public const string DefaultAdminPassword = "ChangeMe_Admin!234";

    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("DbSeeder");
        var db = sp.GetRequiredService<CarePulseDbContext>();
        var hasher = sp.GetRequiredService<IPasswordHasher<User>>();

        try
        {
            await db.Database.MigrateAsync();
        }
        catch (Exception ex)
        {
            // Migrate may fail on first cold start before Postgres is ready;
            // callers can retry. EnsureCreated is intentionally NOT used in production.
            logger.LogWarning(ex, "Database migration failed; will rely on retry / restart.");
            throw;
        }

        if (await db.Users.AnyAsync(u => u.Email == DefaultAdminEmail))
        {
            return;
        }

        var admin = new User
        {
            Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
            Email = DefaultAdminEmail,
            FirstName = "Platform",
            LastName = "Admin",
            Role = UserRole.Admin,
            CreatedAt = DateTime.UtcNow,
            IsActive = true
        };

        admin.PasswordHash = hasher.HashPassword(admin, DefaultAdminPassword);
        db.Users.Add(admin);
        await db.SaveChangesAsync();

        logger.LogInformation(
            "Seeded default Admin account {Email}. Change the password immediately in non-dev environments.",
            DefaultAdminEmail);
    }
}

using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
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
        var db = sp.GetRequiredService<ApplicationDbContext>();

        try
        {
            await db.Database.MigrateAsync();
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Database migration failed; will rely on retry / restart.");
            throw;
        }

        var admin = await db.Users.FirstOrDefaultAsync(u => u.Email == DefaultAdminEmail);
        if (admin is null)
        {
            admin = new User
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                Email = DefaultAdminEmail,
                FirstName = "Platform",
                LastName = "Admin",
                Role = UserRole.Admin,
                CreatedAt = DateTime.UtcNow,
                IsActive = true,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(DefaultAdminPassword)
            };

            db.Users.Add(admin);
            await db.SaveChangesAsync();

            logger.LogInformation(
                "Seeded default Admin account {Email}. Change the password immediately in non-dev environments.",
                DefaultAdminEmail);
            return;
        }

        // Migrate legacy Identity hashes to BCrypt for the bootstrap admin.
        if (!admin.PasswordHash.StartsWith("$2", StringComparison.Ordinal))
        {
            admin.PasswordHash = BCrypt.Net.BCrypt.HashPassword(DefaultAdminPassword);
            await db.SaveChangesAsync();
            logger.LogInformation("Rehashed default Admin password with BCrypt.");
        }
    }
}

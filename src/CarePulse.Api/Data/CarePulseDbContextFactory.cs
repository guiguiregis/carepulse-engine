using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace CarePulse.Api.Data;

/// <summary>
/// Design-time factory for <c>dotnet ef migrations</c> tooling.
/// </summary>
public sealed class CarePulseDbContextFactory : IDesignTimeDbContextFactory<CarePulseDbContext>
{
    public CarePulseDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<CarePulseDbContext>();
        var connectionString =
            Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? "Host=localhost;Port=15432;Database=carepulse;Username=carepulse;Password=carepulse_dev_password";

        optionsBuilder.UseNpgsql(connectionString);
        return new CarePulseDbContext(optionsBuilder.Options);
    }
}

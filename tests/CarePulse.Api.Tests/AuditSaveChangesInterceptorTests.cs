using CarePulse.Api.Data;
using CarePulse.Api.Data.Interceptors;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace CarePulse.Api.Tests;

public class AuditSaveChangesInterceptorTests
{
    [Fact]
    public async Task SavingChanges_WritesAuditLog_AndRedactsPasswordHash()
    {
        var userId = Guid.NewGuid();
        var currentUser = new Mock<ICurrentUserService>();
        currentUser.SetupGet(c => c.UserId).Returns(userId);
        currentUser.SetupGet(c => c.IpAddress).Returns("10.0.0.5");

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .AddInterceptors(new AuditSaveChangesInterceptor(currentUser.Object))
            .Options;

        await using var db = new ApplicationDbContext(options);

        db.Users.Add(new User
        {
            Id = Guid.NewGuid(),
            Email = "audit@test.local",
            PasswordHash = "super-secret-hash",
            Role = UserRole.Patient,
            FirstName = "A",
            LastName = "B",
            CreatedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();

        var log = await db.AuditLogs.SingleAsync();
        Assert.Equal("Created", log.Action);
        Assert.Equal(nameof(User), log.EntityName);
        Assert.Equal(userId, log.UserId);
        Assert.Equal("10.0.0.5", log.IPAddress);
        Assert.Contains("[REDACTED]", log.Changes);
        Assert.DoesNotContain("super-secret-hash", log.Changes);
    }
}

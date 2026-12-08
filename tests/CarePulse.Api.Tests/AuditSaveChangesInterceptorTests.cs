using System.Net;
using System.Security.Claims;
using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Infrastructure.Interceptors;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace CarePulse.Api.Tests;

public class AuditSaveChangesInterceptorTests
{
    private static AuditSaveChangesInterceptor CreateInterceptor(
        Guid? userId = null,
        string? email = null,
        string? ip = "10.0.0.5")
    {
        var httpContext = new DefaultHttpContext();
        if (userId.HasValue || !string.IsNullOrWhiteSpace(email))
        {
            var claims = new List<Claim>();
            if (userId.HasValue)
            {
                claims.Add(new Claim(ClaimTypes.NameIdentifier, userId.Value.ToString()));
            }

            if (!string.IsNullOrWhiteSpace(email))
            {
                claims.Add(new Claim(ClaimTypes.Email, email));
            }

            httpContext.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "Test"));
        }

        if (!string.IsNullOrWhiteSpace(ip)
            && IPAddress.TryParse(ip, out var parsedIp))
        {
            httpContext.Connection.RemoteIpAddress = parsedIp;
        }

        var accessor = new Mock<IHttpContextAccessor>();
        accessor.SetupGet(a => a.HttpContext).Returns(httpContext);
        return new AuditSaveChangesInterceptor(accessor.Object);
    }

    [Fact]
    public async Task SavingChanges_WritesAuditLog_AndRedactsPasswordHash()
    {
        var userId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .AddInterceptors(CreateInterceptor(userId, "actor@test.local"))
            .Options;

        await using var db = new ApplicationDbContext(options);
        var clinicId = Guid.NewGuid();
        db.Clinics.Add(new Clinic
        {
            Id = clinicId,
            Name = "Harbor Health",
            Code = "HARBOR",
            CreatedAt = DateTime.UtcNow
        });

        db.Users.Add(new User
        {
            Id = Guid.NewGuid(),
            ClinicId = clinicId,
            Email = "audit@test.local",
            PasswordHash = "super-secret-hash",
            Role = UserRole.Patient,
            FirstName = "A",
            LastName = "B",
            CreatedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();

        var log = await db.AuditLogs.SingleAsync();
        Assert.Equal("CREATE", log.Action);
        Assert.Equal(nameof(User), log.EntityName);
        Assert.Equal(userId.ToString(), log.UserId);
        Assert.Equal("actor@test.local", log.UserEmail);
        Assert.Equal("10.0.0.5", log.IpAddress);
        Assert.Contains("[REDACTED]", log.Changes);
        Assert.DoesNotContain("super-secret-hash", log.Changes);
    }

    [Fact]
    public async Task SavingChanges_RejectsMutationOfExistingAuditLogs()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .AddInterceptors(CreateInterceptor())
            .Options;

        await using var db = new ApplicationDbContext(options);
        var clinicId = Guid.NewGuid();
        db.Clinics.Add(new Clinic
        {
            Id = clinicId,
            Name = "Harbor Health",
            Code = "HARBOR",
            CreatedAt = DateTime.UtcNow
        });

        db.AuditLogs.Add(new AuditLog
        {
            Id = Guid.NewGuid(),
            ClinicId = clinicId,
            Action = "CREATE",
            EntityName = "Patient",
            EntityId = Guid.NewGuid().ToString(),
            Timestamp = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        var existing = await db.AuditLogs.SingleAsync();
        existing.Action = "TAMPERED";

        var act = async () => await db.SaveChangesAsync();
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(act);
        Assert.Contains("immutable", ex.Message, StringComparison.OrdinalIgnoreCase);
    }
}

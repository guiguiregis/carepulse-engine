using System.Net;
using System.Security.Claims;
using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Infrastructure.Interceptors;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Models.Entities;
using CarePulse.Api.Models.Enums;
using CarePulse.Api.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace CarePulse.Api.Tests;

/// <summary>
/// Unit tests for conflict-free appointment scheduling.
/// </summary>
public class AppointmentServiceTests
{
    private static (ApplicationDbContext Db, AppointmentService Service) CreateSut()
    {
        var httpContext = new DefaultHttpContext();
        httpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new Claim(ClaimTypes.Email, "tester@carepulse.local")
        ], "Test"));
        httpContext.Connection.RemoteIpAddress = IPAddress.Loopback;

        var accessor = new Mock<IHttpContextAccessor>();
        accessor.SetupGet(a => a.HttpContext).Returns(httpContext);

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .AddInterceptors(new AuditSaveChangesInterceptor(accessor.Object))
            .Options;

        var db = new ApplicationDbContext(options);
        var service = new AppointmentService(db, NullLogger<AppointmentService>.Instance);
        return (db, service);
    }

    private static async Task<(Patient Patient, User Practitioner)> SeedAsync(ApplicationDbContext db)
    {
        var patient = new Patient
        {
            Id = Guid.NewGuid(),
            Email = "patient@test.local",
            FirstName = "Pat",
            LastName = "IENT",
            CreatedAt = DateTime.UtcNow
        };

        var practitioner = new User
        {
            Id = Guid.NewGuid(),
            Email = "doc@test.local",
            PasswordHash = "hash",
            Role = UserRole.Practitioner,
            FirstName = "Doc",
            LastName = "TOR",
            CreatedAt = DateTime.UtcNow
        };

        db.Patients.Add(patient);
        db.Users.Add(practitioner);
        await db.SaveChangesAsync();
        return (patient, practitioner);
    }

    [Fact]
    public async Task CreateAsync_WhenNoOverlap_CreatesAppointment()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);

        var result = await service.CreateAsync(new CreateAppointmentRequest
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            ScheduledAt = DateTime.UtcNow.AddDays(1),
            DurationMinutes = 30,
            Notes = "Initial consult"
        });

        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal(AppointmentStatus.Scheduled.ToString(), result.Status);
        Assert.Equal("Pat IENT", result.PatientName);
        Assert.Equal(1, await db.Appointments.CountAsync());
        Assert.True(await db.AuditLogs.AnyAsync(a => a.EntityName == nameof(Appointment) && a.Action == "CREATE"));
    }

    [Fact]
    public async Task CreateAsync_WhenOverlapExists_ThrowsConflict()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);

        var start = DateTime.UtcNow.AddDays(2).Date.AddHours(10);

        await service.CreateAsync(new CreateAppointmentRequest
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            ScheduledAt = start,
            DurationMinutes = 60
        });

        var overlap = async () => await service.CreateAsync(new CreateAppointmentRequest
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            ScheduledAt = start.AddMinutes(30),
            DurationMinutes = 30
        });

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(overlap);
        Assert.Contains("overlaps", ex.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(1, await db.Appointments.CountAsync());
    }

    [Fact]
    public async Task CreateAsync_WhenAdjacentNonOverlapping_Succeeds()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);

        var start = DateTime.UtcNow.AddDays(3).Date.AddHours(9);

        await service.CreateAsync(new CreateAppointmentRequest
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            ScheduledAt = start,
            DurationMinutes = 30
        });

        var second = await service.CreateAsync(new CreateAppointmentRequest
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            ScheduledAt = start.AddMinutes(30),
            DurationMinutes = 30
        });

        Assert.NotEqual(Guid.Empty, second.Id);
        Assert.Equal(2, await db.Appointments.CountAsync());
    }
}

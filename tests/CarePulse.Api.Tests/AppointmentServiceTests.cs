using CarePulse.Api.Data;
using CarePulse.Api.Data.Interceptors;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Enums;
using CarePulse.Api.Services;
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
        var currentUser = new Mock<ICurrentUserService>();
        currentUser.SetupGet(c => c.UserId).Returns(Guid.NewGuid());
        currentUser.SetupGet(c => c.IpAddress).Returns("127.0.0.1");

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .AddInterceptors(new AuditSaveChangesInterceptor(currentUser.Object))
            .Options;

        var db = new ApplicationDbContext(options);
        var service = new AppointmentService(db, NullLogger<AppointmentService>.Instance);
        return (db, service);
    }

    private static async Task<(User Patient, User Practitioner)> SeedUsersAsync(ApplicationDbContext db)
    {
        var patient = new User
        {
            Id = Guid.NewGuid(),
            Email = "patient@test.local",
            PasswordHash = "hash",
            Role = UserRole.Patient,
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

        db.Users.AddRange(patient, practitioner);
        await db.SaveChangesAsync();
        return (patient, practitioner);
    }

    [Fact]
    public async Task CreateAsync_WhenNoOverlap_CreatesAppointment()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedUsersAsync(db);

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
        Assert.Equal(1, await db.Appointments.CountAsync());
        Assert.True(await db.AuditLogs.AnyAsync(a => a.EntityName == nameof(Appointment) && a.Action == "Created"));
    }

    [Fact]
    public async Task CreateAsync_WhenOverlapExists_ThrowsConflict()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedUsersAsync(db);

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
        var (patient, practitioner) = await SeedUsersAsync(db);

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

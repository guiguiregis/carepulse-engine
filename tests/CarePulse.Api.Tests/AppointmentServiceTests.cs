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
using CarePulse.Api.Services.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace CarePulse.Api.Tests;

/// <summary>
/// Unit tests for conflict-free appointment scheduling with Patient entities.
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
        var notifications = new Mock<INotificationService>();
        notifications
            .Setup(n => n.CreateAsync(
                It.IsAny<Guid>(),
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var service = new AppointmentService(
            db,
            NullLogger<AppointmentService>.Instance,
            notifications.Object);
        return (db, service);
    }

    private static async Task<(Patient Patient, User Practitioner)> SeedAsync(ApplicationDbContext db)
    {
        var clinic = new Clinic
        {
            Id = Guid.NewGuid(),
            Name = "Harbor Health",
            Code = "HARBOR",
            CreatedAt = DateTime.UtcNow
        };
        db.Clinics.Add(clinic);

        var patient = new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = clinic.Id,
            Email = "patient@test.local",
            FirstName = "Pat",
            LastName = "IENT",
            CreatedAt = DateTime.UtcNow
        };

        var practitioner = new User
        {
            Id = Guid.NewGuid(),
            ClinicId = clinic.Id,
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
    public async Task CreateAsync_WhenNoOverlap_CreatesAppointmentWithPatientDetails()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);

        var result = await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = DateTime.UtcNow.AddDays(1),
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled,
            Reason = "Initial consult",
            Notes = "Bring prior labs"
        });

        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal(AppointmentStatus.Scheduled.ToString(), result.Status);
        Assert.Equal("Pat", result.PatientFirstName);
        Assert.Equal("IENT", result.PatientLastName);
        Assert.Equal("patient@test.local", result.PatientEmail);
        Assert.Equal("Pat IENT", result.PatientName);
        Assert.Equal("Initial consult", result.Reason);
        Assert.Equal(result.AppointmentDate, result.ScheduledAt);
        Assert.Equal(1, await db.Appointments.CountAsync());
        Assert.True(await db.AuditLogs.AnyAsync(a =>
            a.EntityName == nameof(Appointment) && a.Action == "CREATE"));
    }

    [Fact]
    public async Task CreateAsync_WhenPatientMissing_ThrowsNotFound()
    {
        var (db, service) = CreateSut();
        var (_, practitioner) = await SeedAsync(db);

        var act = async () => await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = Guid.NewGuid(),
            PractitionerId = practitioner.Id,
            AppointmentDate = DateTime.UtcNow.AddDays(1)
        });

        await Assert.ThrowsAsync<KeyNotFoundException>(act);
    }

    [Fact]
    public async Task CreateAsync_WhenOverlapExists_ThrowsConflict()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);

        var start = DateTime.UtcNow.AddDays(2).Date.AddHours(10);

        await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = start,
            DurationMinutes = 60,
            Status = AppointmentStatus.Scheduled
        });

        var overlap = async () => await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = start.AddMinutes(30),
            DurationMinutes = 30,
            Status = AppointmentStatus.Pending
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

        await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = start,
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });

        var second = await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = start.AddMinutes(30),
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });

        Assert.NotEqual(Guid.Empty, second.Id);
        Assert.Equal(2, await db.Appointments.CountAsync());
    }

    [Fact]
    public async Task CancelAsync_SetsCancelledAndWritesAudit()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);

        var created = await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = DateTime.UtcNow.AddDays(4),
            Status = AppointmentStatus.Scheduled
        });

        var cancelled = await service.CancelAsync(created.Id);

        Assert.NotNull(cancelled);
        Assert.Equal(AppointmentStatus.Cancelled.ToString(), cancelled!.Status);
        Assert.True(await db.AuditLogs.AnyAsync(a =>
            a.EntityName == nameof(Appointment)
            && a.EntityId == created.Id.ToString()
            && a.Action == "UPDATE"));
    }

    [Fact]
    public async Task GetAllAsync_OrdersByAppointmentDateDescending()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);

        var earlier = DateTime.UtcNow.AddDays(5).Date.AddHours(9);
        var later = earlier.AddDays(1);

        await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = earlier,
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });

        await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = later,
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });

        var all = await service.GetAllAsync();
        Assert.Equal(2, all.Items.Count);
        Assert.True(all.Items[0].AppointmentDate > all.Items[1].AppointmentDate);
    }

    [Fact]
    public async Task CreateAsync_OutsideOfficeHours_ThrowsConflict()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);
        db.PractitionerSchedules.Add(WeekdayHours(practitioner.Id));
        await db.SaveChangesAsync();

        var act = async () => await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = NextUtc(DayOfWeek.Saturday, 15),
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(act);
        Assert.Contains("office hours", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task CreateAsync_InsideOfficeHours_Succeeds()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);
        db.PractitionerSchedules.Add(WeekdayHours(practitioner.Id));
        await db.SaveChangesAsync();

        var created = await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = NextUtc(DayOfWeek.Wednesday, 15),
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });

        Assert.NotEqual(Guid.Empty, created.Id);
    }

    [Fact]
    public async Task CreateAsync_WhenExistingVisitIsCancelled_AllowsTheSameSlot()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);
        var start = NextUtc(DayOfWeek.Thursday, 11);

        var first = await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = start,
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });
        await service.CancelAsync(first.Id);

        var second = await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            AppointmentDate = start,
            DurationMinutes = 30,
            Status = AppointmentStatus.Scheduled
        });

        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal(2, await db.Appointments.CountAsync());
    }

    [Fact]
    public async Task GetAllAsync_ReturnsOnlyTheRequestedPage()
    {
        var (db, service) = CreateSut();
        var (patient, practitioner) = await SeedAsync(db);
        var first = NextUtc(DayOfWeek.Monday, 9);

        for (var i = 0; i < 3; i++)
        {
            await service.CreateAsync(new CreateAppointmentDto
            {
                PatientId = patient.Id,
                PractitionerId = practitioner.Id,
                AppointmentDate = first.AddDays(i),
                DurationMinutes = 30,
                Status = AppointmentStatus.Scheduled
            });
        }

        var page = await service.GetAllAsync(page: 2, pageSize: 1);

        Assert.Equal(3, page.TotalCount);
        Assert.Equal(3, page.TotalPages);
        Assert.Single(page.Items);
        Assert.Equal(first.AddDays(1), page.Items[0].AppointmentDate);
    }

    private static PractitionerSchedule WeekdayHours(Guid practitionerId) => new()
    {
        PractitionerId = practitionerId,
        StartTime = new TimeOnly(8, 0),
        EndTime = new TimeOnly(19, 0),
        Weekdays = "Monday,Tuesday,Wednesday,Thursday,Friday"
    };

    private static DateTime NextUtc(DayOfWeek day, int hour)
    {
        var date = DateTime.UtcNow.Date.AddDays(1);
        while (date.DayOfWeek != day)
        {
            date = date.AddDays(1);
        }

        return DateTime.SpecifyKind(date.AddHours(hour), DateTimeKind.Utc);
    }
}

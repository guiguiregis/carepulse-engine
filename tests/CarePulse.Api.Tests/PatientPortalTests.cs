using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Models.Enums;
using CarePulse.Api.Services;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace CarePulse.Api.Tests;

public class PatientPortalTests
{
    private sealed class StubUser : ICurrentUserService
    {
        public Guid? UserId { get; init; }
        public Guid? ClinicId { get; init; }
        public string? ClinicName => "Harbor Health";
        public string? Email { get; init; }
        public string? Role { get; init; }
        public string? IpAddress => "127.0.0.1";
    }

    [Fact]
    public async Task CreateAsync_PatientRequest_UsesOwnChartAndStaysPending()
    {
        var clinicId = Guid.NewGuid();
        var own = new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = clinicId,
            Email = "elena@carepulse.local",
            FirstName = "Elena",
            LastName = "Vasquez",
            CreatedAt = DateTime.UtcNow
        };
        var other = new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = clinicId,
            Email = "jonah@carepulse.local",
            FirstName = "Jonah",
            LastName = "Patel",
            CreatedAt = DateTime.UtcNow
        };
        var doctor = new User
        {
            Id = Guid.NewGuid(),
            ClinicId = clinicId,
            Email = "maya@carepulse.local",
            PasswordHash = "hash",
            Role = UserRole.Practitioner,
            FirstName = "Maya",
            LastName = "Chen",
            CreatedAt = DateTime.UtcNow
        };

        var current = new StubUser
        {
            UserId = Guid.NewGuid(),
            ClinicId = clinicId,
            Email = own.Email,
            Role = "Patient"
        };
        await using var db = new ApplicationDbContext(
            new DbContextOptionsBuilder<ApplicationDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .Options,
            current);
        db.Clinics.Add(new Clinic
        {
            Id = clinicId,
            Name = "Harbor Health",
            Code = "H" + Guid.NewGuid().ToString("N")[..6],
            CreatedAt = DateTime.UtcNow
        });
        db.Patients.AddRange(own, other);
        db.Users.Add(doctor);
        await db.SaveChangesAsync();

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
            notifications.Object,
            current);

        var created = await service.CreateAsync(new CreateAppointmentDto
        {
            PatientId = other.Id,
            PractitionerId = doctor.Id,
            AppointmentDate = DateTime.UtcNow.AddDays(2),
            Status = AppointmentStatus.Scheduled,
            Notes = "Should not stick",
            Reason = "Blood pressure check"
        });

        Assert.Equal(own.Id, created.PatientId);
        Assert.Equal(AppointmentStatus.Pending.ToString(), created.Status);
        Assert.Null(created.Notes);
        Assert.Equal("Blood pressure check", created.Reason);
    }
}

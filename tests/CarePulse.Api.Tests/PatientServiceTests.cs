using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Tests;

public class PatientServiceTests
{
    private static PatientService CreateSut(out ApplicationDbContext db)
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        db = new ApplicationDbContext(options);
        var clinic = new Clinic
        {
            Id = Guid.NewGuid(),
            Name = "Harbor Health",
            Code = "HARBOR",
            CreatedAt = DateTime.UtcNow
        };
        db.Clinics.Add(clinic);
        db.SaveChanges();

        return new PatientService(db, new FixedClinicUser(clinic.Id));
    }

    private sealed class FixedClinicUser : ICurrentUserService
    {
        public FixedClinicUser(Guid clinicId) => ClinicId = clinicId;

        public Guid? UserId => null;
        public Guid? ClinicId { get; }
        public string? ClinicName => "Harbor Health";
        public string? IpAddress => null;
    }

    [Fact]
    public async Task CreateAsync_ThenGetAll_ReturnsPatient()
    {
        var sut = CreateSut(out var db);

        var created = await sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Amelia",
            LastName = "Hart",
            Email = "amelia@clinic.test",
            PhoneNumber = "+1-555-0100",
            BloodType = "a+"
        });

        Assert.NotEqual(Guid.Empty, created.Id);
        Assert.Equal("A+", created.BloodType);

        var listed = await sut.GetAllAsync("hart");
        Assert.Single(listed.Items);
        Assert.Equal(created.Id, listed.Items[0].Id);

        await db.DisposeAsync();
    }

    [Fact]
    public async Task DeleteAsync_WhenAppointmentsExist_Throws()
    {
        var sut = CreateSut(out var db);

        var patient = await sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Jordan",
            LastName = "Blake",
            Email = "jordan@clinic.test"
        });

        var stored = await db.Patients.SingleAsync(p => p.Id == patient.Id);
        var practitioner = new User
        {
            Id = Guid.NewGuid(),
            ClinicId = stored.ClinicId,
            Email = "doc@clinic.test",
            PasswordHash = "hash",
            FirstName = "Doc",
            LastName = "Tor",
            Role = Domain.Enums.UserRole.Practitioner,
            CreatedAt = DateTime.UtcNow
        };
        db.Users.Add(practitioner);
        db.Appointments.Add(new Models.Entities.Appointment
        {
            Id = Guid.NewGuid(),
            ClinicId = stored.ClinicId,
            PatientId = patient.Id,
            PractitionerId = practitioner.Id,
            ScheduledAt = DateTime.UtcNow.AddDays(1),
            DurationMinutes = 30
        });
        await db.SaveChangesAsync();

        var act = async () => await sut.DeleteAsync(patient.Id);
        await Assert.ThrowsAsync<InvalidOperationException>(act);

        await db.DisposeAsync();
    }
}

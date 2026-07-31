using CarePulse.Api.Data;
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
        return new PatientService(db);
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
        Assert.Single(listed);
        Assert.Equal(created.Id, listed[0].Id);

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

        db.Appointments.Add(new Models.Entities.Appointment
        {
            Id = Guid.NewGuid(),
            PatientId = patient.Id,
            PractitionerId = Guid.NewGuid(),
            ScheduledAt = DateTime.UtcNow.AddDays(1),
            DurationMinutes = 30
        });
        await db.SaveChangesAsync();

        var act = async () => await sut.DeleteAsync(patient.Id);
        await Assert.ThrowsAsync<InvalidOperationException>(act);

        await db.DisposeAsync();
    }
}

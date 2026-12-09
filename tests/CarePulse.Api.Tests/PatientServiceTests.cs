using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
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
        public string? Email => null;
        public string? Role => null;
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

    [Fact]
    public async Task GetAllAsync_SecondPage_SkipsTheFirstPatient()
    {
        var sut = CreateSut(out var db);
        await sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Amy",
            LastName = "Adams",
            Email = "amy@clinic.test"
        });
        var middle = await sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Bea",
            LastName = "Baker",
            Email = "bea@clinic.test"
        });
        await sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Cara",
            LastName = "Clark",
            Email = "cara@clinic.test"
        });

        var page = await sut.GetAllAsync(page: 2, pageSize: 1);

        Assert.Equal(3, page.TotalCount);
        Assert.Equal(3, page.TotalPages);
        Assert.Equal(middle.Id, Assert.Single(page.Items).Id);

        await db.DisposeAsync();
    }

    [Fact]
    public async Task CreateAsync_WithKnownProblemAndDoctor_StoresTheChart()
    {
        var sut = CreateSut(out var db);
        var clinicId = (await db.Clinics.SingleAsync()).Id;
        var doctor = new User
        {
            Id = Guid.NewGuid(),
            ClinicId = clinicId,
            Email = "maya@clinic.test",
            PasswordHash = "hash",
            FirstName = "Maya",
            LastName = "Chen",
            Role = UserRole.Practitioner,
            IsActive = true
        };
        db.Users.Add(doctor);
        await db.SaveChangesAsync();

        var created = await sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Elena",
            LastName = "Vasquez",
            Email = "elena@clinic.test",
            ProblemCode = "Hypertension",
            ProblemDetail = "Home readings 138/86.",
            AssignedPractitionerId = doctor.Id,
            Sex = "female",
            Allergies = "Penicillin"
        });

        Assert.Equal("hypertension", created.ProblemCode);
        Assert.Equal("Hypertension", created.ProblemLabel);
        Assert.Equal("Maya Chen", created.AssignedPractitionerName);
        Assert.Equal("Female", created.Sex);

        await db.DisposeAsync();
    }

    [Fact]
    public async Task CreateAsync_OtherProblemWithoutDetail_Throws()
    {
        var sut = CreateSut(out var db);

        var act = () => sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Jonah",
            LastName = "Patel",
            Email = "jonah@clinic.test",
            ProblemCode = "other"
        });

        var error = await Assert.ThrowsAsync<ArgumentException>(act);
        Assert.Contains("specific problem", error.Message, StringComparison.OrdinalIgnoreCase);

        await db.DisposeAsync();
    }

    [Fact]
    public async Task CreateAsync_StoresListedAndSpecificMedications()
    {
        var sut = CreateSut(out var db);

        var created = await sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Elena",
            LastName = "Vasquez",
            Email = "meds@clinic.test",
            Sex = "Female",
            Gender = "Woman",
            Medications = ["Lisinopril", "  home compounded drops  ", "Lisinopril"]
        });

        Assert.Equal(["Lisinopril", "home compounded drops"], created.Medications);
        Assert.Equal("Woman", created.Gender);

        await db.DisposeAsync();
    }

    [Fact]
    public async Task CreateAsync_SpecificGenderWithoutDetail_Throws()
    {
        var sut = CreateSut(out var db);

        var act = () => sut.CreateAsync(new CreatePatientDto
        {
            FirstName = "Ari",
            LastName = "Cole",
            Email = "ari@clinic.test",
            Gender = "Specific"
        });

        var error = await Assert.ThrowsAsync<ArgumentException>(act);
        Assert.Contains("specific gender", error.Message, StringComparison.OrdinalIgnoreCase);

        await db.DisposeAsync();
    }

    [Fact]
    public async Task GetByIdAsync_PatientInAnotherClinic_ReturnsNull()
    {
        var database = Guid.NewGuid().ToString();
        var harborId = Guid.NewGuid();
        var northId = Guid.NewGuid();
        var hiddenId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(database)
            .Options;

        await using (var seed = new ApplicationDbContext(options))
        {
            seed.Clinics.AddRange(
                new Clinic { Id = harborId, Name = "Harbor Health", Code = "HARBOR", CreatedAt = DateTime.UtcNow },
                new Clinic { Id = northId, Name = "Northside Clinic", Code = "NORTH", CreatedAt = DateTime.UtcNow });
            seed.Patients.Add(new Patient
            {
                Id = hiddenId,
                ClinicId = northId,
                FirstName = "Priya",
                LastName = "Shah",
                Email = "priya@north.test",
                CreatedAt = DateTime.UtcNow
            });
            await seed.SaveChangesAsync();
        }

        await using var db = new ApplicationDbContext(options, new FixedClinicUser(harborId));
        var sut = new PatientService(db, new FixedClinicUser(harborId));

        Assert.Null(await sut.GetByIdAsync(hiddenId));
    }
}

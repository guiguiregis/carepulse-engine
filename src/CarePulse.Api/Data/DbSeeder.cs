using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Entities;
using CarePulse.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Data;

/// <summary>
/// Applies pending migrations and, when enabled, seeds two demo clinics with fake clinical data.
/// </summary>
public static class DbSeeder
{
    public const string DemoPassword = "ChangeMe_Admin!234";
    public const string HarborAdminEmail = "admin@carepulse.local";
    public const string HarborPractitionerEmail = "maya.chen@carepulse.local";
    public const string HarborPatientEmail = "elena.vasquez@carepulse.local";
    public const string NorthsideAdminEmail = "north.admin@carepulse.local";
    public const string NorthsidePractitionerEmail = "ruth.nguyen@carepulse.local";
    public const string NorthsidePatientEmail = "priya.shah@carepulse.local";

    public static readonly Guid HarborClinicId = Guid.Parse("22222222-2222-2222-2222-222222222222");
    public static readonly Guid NorthsideClinicId = Guid.Parse("33333333-3333-3333-3333-333333333333");
    public static readonly Guid HarborAdminId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    public static readonly Guid HarborPractitionerId = Guid.Parse("44444444-4444-4444-4444-444444444444");
    public static readonly Guid HarborPatientUserId = Guid.Parse("11111111-1111-1111-1111-111111111112");
    public static readonly Guid NorthsideAdminId = Guid.Parse("55555555-5555-5555-5555-555555555555");
    public static readonly Guid NorthsidePatientUserId = Guid.Parse("55555555-5555-5555-5555-555555555503");

    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("DbSeeder");
        var db = sp.GetRequiredService<ApplicationDbContext>();
        var config = sp.GetRequiredService<IConfiguration>();

        try
        {
            await db.Database.MigrateAsync();
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Database migration failed; will rely on retry / restart.");
            throw;
        }

        if (!config.GetValue("Seed:DemoData", false))
        {
            logger.LogInformation("Demo seed skipped (Seed:DemoData is false).");
            return;
        }

        await SeedDemoAsync(db, logger);
    }

    private static async Task SeedDemoAsync(ApplicationDbContext db, ILogger logger)
    {
        var harbor = await EnsureClinicAsync(db, HarborClinicId, "Harbor Health", "HARBOR");
        var northside = await EnsureClinicAsync(db, NorthsideClinicId, "Northside Clinic", "NORTH");
        await db.SaveChangesAsync();

        var harborAdmin = await EnsureUserAsync(
            db, HarborAdminId, HarborAdminEmail, "Platform", "Admin", UserRole.Admin, harbor.Id);
        var practitioner = await EnsureUserAsync(
            db, HarborPractitionerId, HarborPractitionerEmail, "Maya", "Chen", UserRole.Practitioner, harbor.Id, "Family medicine");
        var northAdmin = await EnsureUserAsync(
            db, NorthsideAdminId, NorthsideAdminEmail, "Northside", "Admin", UserRole.Admin, northside.Id);
        var moreDoctors = new (Guid Id, string Email, string First, string Last, string Specialty, Guid ClinicId, int Start, int End)[]
        {
            (Guid.Parse("44444444-4444-4444-4444-444444444401"), "james.okonkwo@carepulse.local", "James", "Okonkwo", "Internal medicine", harbor.Id, 8, 17),
            (Guid.Parse("44444444-4444-4444-4444-444444444402"), "sofia.alvarez@carepulse.local", "Sofia", "Alvarez", "Cardiology", harbor.Id, 8, 16),
            (Guid.Parse("44444444-4444-4444-4444-444444444403"), "helen.park@carepulse.local", "Helen", "Park", "Psychiatry", harbor.Id, 10, 18),
            (Guid.Parse("44444444-4444-4444-4444-444444444404"), "noah.idris@carepulse.local", "Noah", "Idris", "Orthopedics", harbor.Id, 9, 17),
            (Guid.Parse("44444444-4444-4444-4444-444444444405"), "amira.hassan@carepulse.local", "Amira", "Hassan", "Endocrinology", harbor.Id, 8, 15),
            (Guid.Parse("44444444-4444-4444-4444-444444444406"), "lucas.meyer@carepulse.local", "Lucas", "Meyer", "Dermatology", harbor.Id, 9, 18),
            (Guid.Parse("55555555-5555-5555-5555-555555555501"), "ruth.nguyen@carepulse.local", "Ruth", "Nguyen", "Family medicine", northside.Id, 8, 17),
            (Guid.Parse("55555555-5555-5555-5555-555555555502"), "omar.farouk@carepulse.local", "Omar", "Farouk", "Cardiology", northside.Id, 8, 16)
        };
        foreach (var doctor in moreDoctors)
        {
            await EnsureUserAsync(
                db, doctor.Id, doctor.Email, doctor.First, doctor.Last, UserRole.Practitioner, doctor.ClinicId, doctor.Specialty);
        }
        await EnsureUserAsync(
            db, HarborPatientUserId, HarborPatientEmail, "Elena", "Vasquez", UserRole.Patient, harbor.Id);
        await EnsureUserAsync(
            db, NorthsidePatientUserId, NorthsidePatientEmail, "Priya", "Shah", UserRole.Patient, northside.Id);
        await db.SaveChangesAsync();

        var elena = await EnsurePatientAsync(
            db,
            Guid.Parse("66666666-6666-6666-6666-666666666666"),
            harbor.Id,
            "Elena",
            "Vasquez",
            HarborPatientEmail,
            "+1-555-0142",
            "O+",
            "hypertension",
            "Home readings 138/86.",
            practitioner.Id,
            new DateOnly(1984, 3, 12),
            "Female",
            "Penicillin",
            "Woman",
            "Lisinopril");
        if (string.IsNullOrWhiteSpace(elena.MedicalNotes))
        {
            elena.MedicalNotes = "Reviewed your chart. Keep logging home blood pressure readings.";
        }
        var jonah = await EnsurePatientAsync(
            db,
            Guid.Parse("77777777-7777-7777-7777-777777777777"),
            harbor.Id,
            "Jonah",
            "Patel",
            "jonah.patel@harbor.example",
            "+1-555-0177",
            "A-",
            "anxiety",
            "New to the practice. Trouble sleeping.",
            practitioner.Id,
            new DateOnly(1998, 11, 2),
            "Male",
            null,
            "Man",
            "Sertraline");
        var priya = await EnsurePatientAsync(
            db,
            Guid.Parse("88888888-8888-8888-8888-888888888888"),
            northside.Id,
            "Priya",
            "Shah",
            NorthsidePatientEmail,
            "+1-555-0190",
            "B+",
            "diabetes",
            "Checking fasting glucose.",
            northAdmin.Id,
            new DateOnly(1976, 7, 19),
            "Female",
            null);
        await EnsurePatientAsync(
            db,
            Guid.Parse("99999999-9999-9999-9999-999999999999"),
            northside.Id,
            "Owen",
            "Brooks",
            "owen.brooks@northside.example",
            "+1-555-0114",
            "AB+",
            "annual-physical",
            null,
            northAdmin.Id,
            new DateOnly(1991, 1, 8),
            "Male",
            null);

        await EnsureReviewAsync(
            db,
            Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1"),
            harbor.Id,
            practitioner.Id,
            elena.Id,
            5,
            "Clear explanations, and she never rushes the visit.");

        await EnsureAppointmentAsync(
            db,
            Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"),
            harbor.Id,
            elena.Id,
            practitioner.Id,
            DateTime.UtcNow.Date.AddDays(2).AddHours(15),
            "Follow-up consult",
            AppointmentStatus.Scheduled,
            "Blood pressure at goal. Continue current plan and recheck in two weeks.");
        await EnsureAppointmentAsync(
            db,
            Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2"),
            harbor.Id,
            jonah.Id,
            practitioner.Id,
            DateTime.UtcNow.Date.AddDays(6).AddHours(15),
            "New patient intake",
            AppointmentStatus.Pending);
        await EnsureAppointmentAsync(
            db,
            Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3"),
            northside.Id,
            priya.Id,
            northAdmin.Id,
            DateTime.UtcNow.Date.AddDays(3).AddHours(16),
            "Blood pressure check",
            AppointmentStatus.Confirmed,
            "Reviewed home log. No chest pain.");

        await EnsureScheduleAsync(db, harborAdmin.Id);
        await EnsureScheduleAsync(db, practitioner.Id);
        await EnsureScheduleAsync(db, northAdmin.Id);
        foreach (var doctor in moreDoctors)
        {
            await EnsureScheduleAsync(db, doctor.Id, new TimeOnly(doctor.Start, 0), new TimeOnly(doctor.End, 0));
        }

        var overlapChecks = await db.Appointments
            .IgnoreQueryFilters()
            .Where(a => a.Reason == "Overlap check")
            .ToListAsync();
        db.Appointments.RemoveRange(overlapChecks);

        await db.SaveChangesAsync();

        logger.LogInformation(
            "Demo clinics ready. Harbor admin {HarborEmail}, practitioner {PractitionerEmail}, patient {PatientEmail}. Northside admin {NorthsideEmail}, practitioner {NorthPractitionerEmail}, patient {NorthPatientEmail}. Password is the shared demo password.",
            HarborAdminEmail,
            HarborPractitionerEmail,
            HarborPatientEmail,
            NorthsideAdminEmail,
            NorthsidePractitionerEmail,
            NorthsidePatientEmail);

        _ = harborAdmin;
    }

    private static async Task<Clinic> EnsureClinicAsync(
        ApplicationDbContext db,
        Guid id,
        string name,
        string code)
    {
        var clinic = await db.Clinics.FirstOrDefaultAsync(c => c.Id == id || c.Code == code);
        if (clinic is null)
        {
            clinic = new Clinic
            {
                Id = id,
                Name = name,
                Code = code,
                TimeZoneId = "America/New_York",
                CreatedAt = DateTime.UtcNow
            };
            db.Clinics.Add(clinic);
            return clinic;
        }

        clinic.Name = name;
        clinic.Code = code;
        if (string.IsNullOrWhiteSpace(clinic.TimeZoneId))
        {
            clinic.TimeZoneId = "America/New_York";
        }
        return clinic;
    }

    private static async Task<User> EnsureUserAsync(
        ApplicationDbContext db,
        Guid id,
        string email,
        string firstName,
        string lastName,
        UserRole role,
        Guid clinicId,
        string? specialty = null)
    {
        var normalized = email.Trim().ToLowerInvariant();
        var user = await db.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Email == normalized);

        if (user is null)
        {
            user = new User
            {
                Id = id,
                Email = normalized,
                FirstName = firstName,
                LastName = lastName,
                Role = role,
                ClinicId = clinicId,
                CreatedAt = DateTime.UtcNow,
                IsActive = true,
                Specialty = specialty,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(DemoPassword)
            };
            db.Users.Add(user);
            return user;
        }

        user.FirstName = firstName;
        user.LastName = lastName;
        user.Role = role;
        user.ClinicId = clinicId;
        user.IsActive = true;
        if (!string.IsNullOrWhiteSpace(specialty))
        {
            user.Specialty = specialty;
        }
        if (!user.PasswordHash.StartsWith("$2", StringComparison.Ordinal))
        {
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(DemoPassword);
        }

        return user;
    }

    private static async Task<Patient> EnsurePatientAsync(
        ApplicationDbContext db,
        Guid id,
        Guid clinicId,
        string firstName,
        string lastName,
        string email,
        string phone,
        string bloodType,
        string? problemCode = null,
        string? problemDetail = null,
        Guid? assignedPractitionerId = null,
        DateOnly? dateOfBirth = null,
        string? sex = null,
        string? allergies = null,
        string? gender = null,
        string? medications = null)
    {
        var normalized = email.Trim().ToLowerInvariant();
        var patient = await db.Patients
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(p => p.Id == id || (p.ClinicId == clinicId && p.Email == normalized));

        if (patient is null)
        {
            patient = new Patient
            {
                Id = id,
                ClinicId = clinicId,
                FirstName = firstName,
                LastName = lastName,
                Email = normalized,
                PhoneNumber = phone,
                BloodType = bloodType,
                ProblemCode = problemCode,
                ProblemDetail = problemDetail,
                AssignedPractitionerId = assignedPractitionerId,
                DateOfBirth = dateOfBirth,
                Sex = sex,
                Gender = gender,
                Medications = medications,
                Allergies = allergies,
                CreatedAt = DateTime.UtcNow
            };
            db.Patients.Add(patient);
            return patient;
        }

        patient.ClinicId = clinicId;
        patient.FirstName = firstName;
        patient.LastName = lastName;
        patient.Email = normalized;
        patient.PhoneNumber = phone;
        patient.BloodType = bloodType;
        if (string.IsNullOrWhiteSpace(patient.ProblemCode) && problemCode is not null)
        {
            patient.ProblemCode = problemCode;
            patient.ProblemDetail = problemDetail;
            patient.AssignedPractitionerId = assignedPractitionerId;
            patient.DateOfBirth = dateOfBirth;
            patient.Sex = sex;
            patient.Allergies = allergies;
            patient.Gender = gender;
            patient.Medications = medications;
        }
        if (string.IsNullOrWhiteSpace(patient.Gender) && gender is not null)
        {
            patient.Gender = gender;
        }
        if (string.IsNullOrWhiteSpace(patient.Medications) && medications is not null)
        {
            patient.Medications = medications;
        }
        return patient;
    }

    private static async Task EnsureAppointmentAsync(
        ApplicationDbContext db,
        Guid id,
        Guid clinicId,
        Guid patientId,
        Guid practitionerId,
        DateTime scheduledAt,
        string reason,
        AppointmentStatus status,
        string? notes = null)
    {
        var existing = await db.Appointments
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(a => a.Id == id);

        if (existing is not null)
        {
            existing.ScheduledAt = DateTime.SpecifyKind(scheduledAt, DateTimeKind.Utc);
            existing.DurationMinutes = 30;
            if (string.IsNullOrWhiteSpace(existing.Notes) && !string.IsNullOrWhiteSpace(notes))
            {
                existing.Notes = notes;
            }
            return;
        }

        db.Appointments.Add(new Appointment
        {
            Id = id,
            ClinicId = clinicId,
            PatientId = patientId,
            PractitionerId = practitionerId,
            ScheduledAt = DateTime.SpecifyKind(scheduledAt, DateTimeKind.Utc),
            DurationMinutes = 30,
            Status = status,
            Reason = reason,
            Notes = notes,
            CreatedAt = DateTime.UtcNow
        });
    }

    private static async Task EnsureReviewAsync(
        ApplicationDbContext db,
        Guid id,
        Guid clinicId,
        Guid practitionerId,
        Guid patientId,
        int rating,
        string note)
    {
        var existing = await db.DoctorReviews
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(r => r.Id == id || (r.PractitionerId == practitionerId && r.PatientId == patientId));
        if (existing is not null)
        {
            return;
        }

        db.DoctorReviews.Add(new DoctorReview
        {
            Id = id,
            ClinicId = clinicId,
            PractitionerId = practitionerId,
            PatientId = patientId,
            Rating = rating,
            Note = note,
            CreatedAt = DateTime.UtcNow
        });
    }

    private static async Task EnsureScheduleAsync(
        ApplicationDbContext db,
        Guid practitionerId,
        TimeOnly? start = null,
        TimeOnly? end = null)
    {
        var startTime = start ?? new TimeOnly(8, 0);
        var endTime = end ?? new TimeOnly(19, 0);
        var schedule = await db.PractitionerSchedules
            .FirstOrDefaultAsync(s => s.PractitionerId == practitionerId);

        if (schedule is null)
        {
            db.PractitionerSchedules.Add(new PractitionerSchedule
            {
                PractitionerId = practitionerId,
                StartTime = startTime,
                EndTime = endTime,
                Weekdays = "Monday,Tuesday,Wednesday,Thursday,Friday"
            });
            return;
        }

        schedule.StartTime = startTime;
        schedule.EndTime = endTime;
        schedule.Weekdays = "Monday,Tuesday,Wednesday,Thursday,Friday";
    }
}

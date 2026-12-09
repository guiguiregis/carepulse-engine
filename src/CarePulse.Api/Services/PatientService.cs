using CarePulse.Api.Data;
using CarePulse.Api.Domain;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

/// <summary>
/// CRUD operations for clinical patient records.
/// </summary>
public sealed class PatientService : IPatientService
{
    private static readonly HashSet<string> AllowedSex = new(StringComparer.OrdinalIgnoreCase)
    {
        "Female",
        "Male",
        "Intersex",
        "Unspecified"
    };

    private static readonly HashSet<string> AllowedGender = new(StringComparer.OrdinalIgnoreCase)
    {
        "Woman",
        "Man",
        "Nonbinary",
        "Prefer not to say",
        "Specific"
    };

    private readonly ApplicationDbContext _db;
    private readonly ICurrentUserService? _currentUser;
    private readonly IPatientFileService? _files;
    private readonly INotificationService? _notifications;

    public PatientService(
        ApplicationDbContext db,
        ICurrentUserService? currentUser = null,
        IPatientFileService? files = null,
        INotificationService? notifications = null)
    {
        _db = db;
        _currentUser = currentUser;
        _files = files;
        _notifications = notifications;
    }

    public async Task<PagedResult<PatientDto>> GetAllAsync(
        string? search = null,
        int page = 1,
        int pageSize = 25,
        CancellationToken cancellationToken = default)
    {
        (page, pageSize) = Paging.Normalize(page, pageSize);
        var query = _db.Patients.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(p =>
                p.FirstName.ToLower().Contains(term)
                || p.LastName.ToLower().Contains(term)
                || p.Email.ToLower().Contains(term)
                || (p.PhoneNumber != null && p.PhoneNumber.ToLower().Contains(term)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var patients = await query
            .Include(p => p.AssignedPractitioner)
            .OrderBy(p => p.LastName)
            .ThenBy(p => p.FirstName)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return Paging.Result(patients.Select(MapToDto).ToList(), page, pageSize, totalCount);
    }

    public async Task<PatientDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var patient = await _db.Patients.AsNoTracking()
            .Include(p => p.AssignedPractitioner)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        return patient is null ? null : MapToDto(patient);
    }

    public async Task<PatientDto> CreateAsync(
        CreatePatientDto request,
        CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        var exists = await _db.Patients.AnyAsync(p => p.Email == email, cancellationToken);
        if (exists)
        {
            throw new InvalidOperationException("A patient with this email already exists in this clinic.");
        }

        var patient = new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = RequireClinicId(),
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Email = email,
            PhoneNumber = NormalizeOptional(request.PhoneNumber),
            DateOfBirth = request.DateOfBirth,
            BloodType = NormalizeOptional(request.BloodType)?.ToUpperInvariant(),
            MedicalNotes = NormalizeOptional(request.MedicalNotes),
            CreatedAt = DateTime.UtcNow
        };
        await ApplyIntakeAsync(
            patient,
            request.ProblemCode,
            request.ProblemDetail,
            request.Allergies,
            request.Sex,
            request.Gender,
            request.GenderDetail,
            request.Medications,
            request.EmergencyContactName,
            request.EmergencyContactPhone,
            request.AssignedPractitionerId,
            cancellationToken);

        _db.Patients.Add(patient);
        await _db.SaveChangesAsync(cancellationToken);

        return MapToDto(patient);
    }

    public async Task<PatientDto?> UpdateAsync(
        Guid id,
        UpdatePatientDto request,
        CancellationToken cancellationToken = default)
    {
        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (patient is null)
        {
            return null;
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var emailTaken = await _db.Patients.AnyAsync(
            p => p.Email == email && p.Id != id,
            cancellationToken);

        if (emailTaken)
        {
            throw new InvalidOperationException("A patient with this email already exists in this clinic.");
        }

        patient.FirstName = request.FirstName.Trim();
        patient.LastName = request.LastName.Trim();
        patient.Email = email;
        var previousNotes = patient.MedicalNotes;
        patient.PhoneNumber = NormalizeOptional(request.PhoneNumber);
        patient.DateOfBirth = request.DateOfBirth;
        patient.BloodType = NormalizeOptional(request.BloodType)?.ToUpperInvariant();
        patient.MedicalNotes = NormalizeOptional(request.MedicalNotes);
        await ApplyIntakeAsync(
            patient,
            request.ProblemCode,
            request.ProblemDetail,
            request.Allergies,
            request.Sex,
            request.Gender,
            request.GenderDetail,
            request.Medications,
            request.EmergencyContactName,
            request.EmergencyContactPhone,
            request.AssignedPractitionerId,
            cancellationToken);

        await _db.SaveChangesAsync(cancellationToken);
        await NotifyProfileNoteAsync(patient, previousNotes, cancellationToken);
        return MapToDto(patient);
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (patient is null)
        {
            return false;
        }

        var hasAppointments = await _db.Appointments
            .AnyAsync(a => a.PatientId == id, cancellationToken);

        if (hasAppointments)
        {
            throw new InvalidOperationException(
                "Cannot delete a patient who still has appointments. Cancel or reassign them first.");
        }

        if (_files is not null)
        {
            await _files.DeleteAllAsync(id, cancellationToken);
        }

        _db.Patients.Remove(patient);
        await _db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<PatientDto> GetMineAsync(CancellationToken cancellationToken = default)
    {
        var patient = await FindOrCreateMineAsync(cancellationToken);
        return MapToDto(patient);
    }

    public async Task<PatientDto> UpdateMineAsync(
        UpdatePatientDto request,
        CancellationToken cancellationToken = default)
    {
        var user = await RequirePatientUserAsync(cancellationToken);
        var patient = await FindOrCreateMineAsync(cancellationToken);
        var email = request.Email.Trim().ToLowerInvariant();

        var emailTaken = await _db.Patients.AnyAsync(
            p => p.Email == email && p.Id != patient.Id,
            cancellationToken);
        if (emailTaken)
        {
            throw new InvalidOperationException("A patient with this email already exists in this clinic.");
        }

        var accountTaken = await _db.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == email && u.Id != user.Id, cancellationToken);
        if (accountTaken)
        {
            throw new InvalidOperationException("An account with this email already exists.");
        }

        patient.FirstName = request.FirstName.Trim();
        patient.LastName = request.LastName.Trim();
        patient.Email = email;
        patient.PhoneNumber = NormalizeOptional(request.PhoneNumber);
        patient.DateOfBirth = request.DateOfBirth;
        patient.BloodType = NormalizeOptional(request.BloodType)?.ToUpperInvariant();
        await ApplyIntakeAsync(
            patient,
            request.ProblemCode,
            request.ProblemDetail,
            request.Allergies,
            request.Sex,
            request.Gender,
            request.GenderDetail,
            request.Medications,
            request.EmergencyContactName,
            request.EmergencyContactPhone,
            request.AssignedPractitionerId,
            cancellationToken);

        user.FirstName = patient.FirstName;
        user.LastName = patient.LastName;
        user.Email = email;

        await _db.SaveChangesAsync(cancellationToken);
        return MapToDto(patient);
    }

    private async Task<Patient> FindOrCreateMineAsync(CancellationToken cancellationToken)
    {
        var user = await RequirePatientUserAsync(cancellationToken);
        var email = user.Email.Trim().ToLowerInvariant();
        var patient = await _db.Patients
            .Include(p => p.AssignedPractitioner)
            .FirstOrDefaultAsync(p => p.Email == email, cancellationToken);

        if (patient is not null)
        {
            return patient;
        }

        patient = new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = user.ClinicId,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Email = email,
            CreatedAt = DateTime.UtcNow
        };
        _db.Patients.Add(patient);
        await _db.SaveChangesAsync(cancellationToken);
        return patient;
    }

    private async Task<User> RequirePatientUserAsync(CancellationToken cancellationToken)
    {
        if (_currentUser?.UserId is not Guid userId)
        {
            throw new UnauthorizedAccessException("Authenticated user id is missing from the token.");
        }

        var user = await _db.Users.FirstOrDefaultAsync(
            u => u.Id == userId && u.IsActive,
            cancellationToken)
            ?? throw new UnauthorizedAccessException("Authenticated user id is missing from the token.");

        if (user.Role != UserRole.Patient)
        {
            throw new InvalidOperationException("Only a patient can edit this chart.");
        }

        return user;
    }

    private async Task NotifyProfileNoteAsync(
        Patient patient,
        string? previousNotes,
        CancellationToken cancellationToken)
    {
        if (_notifications is null || string.IsNullOrWhiteSpace(patient.MedicalNotes))
        {
            return;
        }

        if (string.Equals(previousNotes, patient.MedicalNotes, StringComparison.Ordinal))
        {
            return;
        }

        if (string.Equals(_currentUser?.Role, "Patient", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var accountId = await _db.Users.AsNoTracking()
            .Where(u => u.Email == patient.Email && u.Role == UserRole.Patient)
            .Select(u => u.Id)
            .FirstOrDefaultAsync(cancellationToken);
        if (accountId == Guid.Empty)
        {
            return;
        }

        await _notifications.CreateAsync(
            accountId,
            "Note on your profile",
            patient.MedicalNotes,
            "Profile",
            "/dashboard",
            cancellationToken);
    }

    private async Task ApplyIntakeAsync(
        Patient patient,
        string? problemCode,
        string? problemDetail,
        string? allergies,
        string? sex,
        string? gender,
        string? genderDetail,
        IReadOnlyList<string>? medications,
        string? emergencyName,
        string? emergencyPhone,
        Guid? assignedPractitionerId,
        CancellationToken cancellationToken)
    {
        var code = NormalizeOptional(problemCode)?.ToLowerInvariant();
        var detail = NormalizeOptional(problemDetail);
        if (code is not null && IntakeProblems.Find(code) is null)
        {
            throw new ArgumentException("Choose a problem from the list, or Other.");
        }

        if (code == "other" && detail is null)
        {
            throw new ArgumentException("Describe the specific problem.");
        }

        var canonicalSex = CanonicalSex(sex);
        var canonicalGender = CanonicalGender(gender, genderDetail);
        User? doctor = null;
        if (assignedPractitionerId is Guid doctorId && doctorId != Guid.Empty)
        {
            doctor = await _db.Users.FirstOrDefaultAsync(
                u => u.Id == doctorId && u.IsActive,
                cancellationToken);
            if (doctor is null || (doctor.Role != UserRole.Practitioner && doctor.Role != UserRole.Admin))
            {
                throw new ArgumentException("Choose a doctor in this clinic.");
            }
        }

        patient.ProblemCode = code;
        patient.ProblemDetail = detail;
        patient.Allergies = NormalizeOptional(allergies);
        patient.Sex = canonicalSex;
        patient.Gender = canonicalGender;
        patient.GenderDetail = canonicalGender == "Specific" ? NormalizeOptional(genderDetail) : null;
        patient.Medications = JoinMedications(medications);
        patient.EmergencyContactName = NormalizeOptional(emergencyName);
        patient.EmergencyContactPhone = NormalizeOptional(emergencyPhone);
        patient.AssignedPractitionerId = doctor?.Id;
        patient.AssignedPractitioner = doctor;
    }

    private static string? CanonicalSex(string? value)
    {
        var sex = NormalizeOptional(value);
        if (sex is null)
        {
            return null;
        }

        var match = AllowedSex.FirstOrDefault(item => item.Equals(sex, StringComparison.OrdinalIgnoreCase));
        if (match is null)
        {
            throw new ArgumentException("Sex must be Female, Male, Intersex, or Unspecified.");
        }

        return match;
    }

    private static string? CanonicalGender(string? value, string? detail)
    {
        var gender = NormalizeOptional(value);
        if (gender is null)
        {
            return null;
        }

        var match = AllowedGender.FirstOrDefault(item => item.Equals(gender, StringComparison.OrdinalIgnoreCase));
        if (match is null)
        {
            throw new ArgumentException("Choose a gender from the list, or Specific.");
        }

        if (match == "Specific" && NormalizeOptional(detail) is null)
        {
            throw new ArgumentException("Describe the specific gender.");
        }

        return match;
    }

    private static string? JoinMedications(IReadOnlyList<string>? medications)
    {
        if (medications is null || medications.Count == 0)
        {
            return null;
        }

        var names = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in medications)
        {
            var name = raw?.Trim();
            if (string.IsNullOrEmpty(name))
            {
                continue;
            }

            if (name.Length > 80)
            {
                throw new ArgumentException("Each medication name must be 80 characters or fewer.");
            }

            if (seen.Add(name))
            {
                names.Add(name);
            }
        }

        if (names.Count > 30)
        {
            throw new ArgumentException("A chart can list up to 30 medications.");
        }

        return names.Count == 0 ? null : string.Join('\n', names);
    }

    private static IReadOnlyList<string> SplitMedications(string? stored) =>
        string.IsNullOrWhiteSpace(stored)
            ? []
            : stored.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    private Guid RequireClinicId()
    {
        if (_currentUser?.ClinicId is Guid clinicId && clinicId != Guid.Empty)
        {
            return clinicId;
        }

        if (_currentUser is null)
        {
            return Guid.Empty;
        }

        throw new UnauthorizedAccessException("Clinic context is missing from the token.");
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static PatientDto MapToDto(Patient patient) => new()
    {
        Id = patient.Id,
        FirstName = patient.FirstName,
        LastName = patient.LastName,
        Email = patient.Email,
        PhoneNumber = patient.PhoneNumber,
        DateOfBirth = patient.DateOfBirth,
        BloodType = patient.BloodType,
        Sex = patient.Sex,
        Gender = patient.Gender,
        GenderDetail = patient.GenderDetail,
        Medications = SplitMedications(patient.Medications),
        ProblemCode = patient.ProblemCode,
        ProblemLabel = IntakeProblems.Find(patient.ProblemCode)?.Label,
        ProblemDetail = patient.ProblemDetail,
        Allergies = patient.Allergies,
        EmergencyContactName = patient.EmergencyContactName,
        EmergencyContactPhone = patient.EmergencyContactPhone,
        AssignedPractitionerId = patient.AssignedPractitionerId,
        AssignedPractitionerName = patient.AssignedPractitioner is null
            ? null
            : $"{patient.AssignedPractitioner.FirstName} {patient.AssignedPractitioner.LastName}".Trim(),
        MedicalNotes = patient.MedicalNotes,
        CreatedAt = patient.CreatedAt
    };
}

using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

/// <summary>
/// CRUD operations for clinical patient records.
/// </summary>
public sealed class PatientService : IPatientService
{
    private readonly ApplicationDbContext _db;
    private readonly ICurrentUserService? _currentUser;

    public PatientService(ApplicationDbContext db, ICurrentUserService? currentUser = null)
    {
        _db = db;
        _currentUser = currentUser;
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
        patient.PhoneNumber = NormalizeOptional(request.PhoneNumber);
        patient.DateOfBirth = request.DateOfBirth;
        patient.BloodType = NormalizeOptional(request.BloodType)?.ToUpperInvariant();
        patient.MedicalNotes = NormalizeOptional(request.MedicalNotes);

        await _db.SaveChangesAsync(cancellationToken);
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

        _db.Patients.Remove(patient);
        await _db.SaveChangesAsync(cancellationToken);
        return true;
    }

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
        MedicalNotes = patient.MedicalNotes,
        CreatedAt = patient.CreatedAt
    };
}

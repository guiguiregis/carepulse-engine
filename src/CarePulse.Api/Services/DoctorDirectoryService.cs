using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

/// <summary>
/// Clinic doctor profiles and the notes patients leave on them.
/// </summary>
public sealed class DoctorDirectoryService : IDoctorDirectoryService
{
    private readonly ApplicationDbContext _db;
    private readonly ICurrentUserService? _currentUser;
    private readonly INotificationService _notifications;

    public DoctorDirectoryService(
        ApplicationDbContext db,
        INotificationService notifications,
        ICurrentUserService? currentUser = null)
    {
        _db = db;
        _notifications = notifications;
        _currentUser = currentUser;
    }

    public async Task<IReadOnlyList<PractitionerSummaryDto>> ListAsync(
        CancellationToken cancellationToken = default)
    {
        var doctors = await LoadDoctorsAsync(cancellationToken);
        var schedules = await LoadSchedulesAsync(cancellationToken);
        var stats = await ReviewStatsAsync(cancellationToken);

        return doctors
            .Select(doctor => ToSummary(doctor, schedules, stats))
            .ToList();
    }

    public async Task<PractitionerDetailDto?> GetAsync(
        Guid practitionerId,
        CancellationToken cancellationToken = default)
    {
        var doctor = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(
                u => u.Id == practitionerId && u.IsActive && u.Role == UserRole.Practitioner,
                cancellationToken);
        if (doctor is null)
        {
            return null;
        }

        var schedules = await LoadSchedulesAsync(cancellationToken);
        var reviews = await _db.DoctorReviews.AsNoTracking()
            .Include(r => r.Patient)
            .Where(r => r.PractitionerId == practitionerId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);

        var mineId = await OwnPatientIdAsync(cancellationToken);
        var mapped = reviews.Select(review => MapReview(review, mineId)).ToList();
        schedules.TryGetValue(doctor.Id, out var schedule);

        return new PractitionerDetailDto
        {
            Id = doctor.Id,
            FirstName = doctor.FirstName,
            LastName = doctor.LastName,
            Email = doctor.Email,
            Specialty = doctor.Specialty,
            OfficeStart = schedule?.StartTime.ToString("HH:mm"),
            OfficeEnd = schedule?.EndTime.ToString("HH:mm"),
            OfficeWeekdays = schedule?.Weekdays,
            AverageRating = mapped.Count == 0 ? null : Math.Round(mapped.Average(r => r.Rating), 1),
            ReviewCount = mapped.Count,
            Reviews = mapped,
            Mine = mapped.FirstOrDefault(r => r.IsMine)
        };
    }

    public async Task<DoctorReviewDto> UpsertReviewAsync(
        Guid practitionerId,
        UpsertDoctorReviewDto request,
        CancellationToken cancellationToken = default)
    {
        if (!string.Equals(_currentUser?.Role, "Patient", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Only a patient can leave a note on a doctor.");
        }

        var note = request.Note.Trim();
        if (note.Length == 0)
        {
            throw new ArgumentException("Write a short note about this doctor.");
        }

        var doctor = await _db.Users.FirstOrDefaultAsync(
            u => u.Id == practitionerId && u.IsActive && u.Role == UserRole.Practitioner,
            cancellationToken)
            ?? throw new KeyNotFoundException("Doctor not found.");

        var patient = await OwnPatientAsync(cancellationToken)
            ?? throw new InvalidOperationException("Save your profile before reviewing a doctor.");

        var existing = await _db.DoctorReviews.FirstOrDefaultAsync(
            r => r.PractitionerId == doctor.Id && r.PatientId == patient.Id,
            cancellationToken);

        if (existing is null)
        {
            existing = new DoctorReview
            {
                Id = Guid.NewGuid(),
                ClinicId = patient.ClinicId,
                PractitionerId = doctor.Id,
                PatientId = patient.Id,
                Rating = request.Rating,
                Note = note,
                CreatedAt = DateTime.UtcNow
            };
            _db.DoctorReviews.Add(existing);
        }
        else
        {
            existing.Rating = request.Rating;
            existing.Note = note;
            existing.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(cancellationToken);

        await _notifications.CreateAsync(
            doctor.Id,
            "Note on your profile",
            $"{patient.FirstName} {patient.LastName} left a {request.Rating}-star note.",
            "Review",
            $"/dashboard/doctors/{doctor.Id}",
            cancellationToken);

        return new DoctorReviewDto
        {
            Id = existing.Id,
            PractitionerId = doctor.Id,
            AuthorName = AuthorName(patient),
            IsMine = true,
            Rating = existing.Rating,
            Note = existing.Note,
            CreatedAt = existing.CreatedAt
        };
    }

    private async Task<List<User>> LoadDoctorsAsync(CancellationToken cancellationToken) =>
        await _db.Users.AsNoTracking()
            .Where(u => u.IsActive && u.Role == UserRole.Practitioner)
            .OrderBy(u => u.LastName)
            .ThenBy(u => u.FirstName)
            .ToListAsync(cancellationToken);

    private async Task<Dictionary<Guid, PractitionerSchedule>> LoadSchedulesAsync(
        CancellationToken cancellationToken) =>
        await _db.PractitionerSchedules.AsNoTracking()
            .ToDictionaryAsync(s => s.PractitionerId, cancellationToken);

    private async Task<Dictionary<Guid, (double Average, int Count)>> ReviewStatsAsync(
        CancellationToken cancellationToken)
    {
        var rows = await _db.DoctorReviews.AsNoTracking()
            .Select(r => new { r.PractitionerId, r.Rating })
            .ToListAsync(cancellationToken);

        return rows
            .GroupBy(r => r.PractitionerId)
            .ToDictionary(
                g => g.Key,
                g => (Math.Round(g.Average(r => (double)r.Rating), 1), g.Count()));
    }

    private static PractitionerSummaryDto ToSummary(
        User doctor,
        IReadOnlyDictionary<Guid, PractitionerSchedule> schedules,
        IReadOnlyDictionary<Guid, (double Average, int Count)> stats)
    {
        schedules.TryGetValue(doctor.Id, out var schedule);
        stats.TryGetValue(doctor.Id, out var stat);
        return new PractitionerSummaryDto
        {
            Id = doctor.Id,
            FirstName = doctor.FirstName,
            LastName = doctor.LastName,
            Email = doctor.Email,
            Specialty = doctor.Specialty,
            OfficeStart = schedule?.StartTime.ToString("HH:mm"),
            OfficeEnd = schedule?.EndTime.ToString("HH:mm"),
            OfficeWeekdays = schedule?.Weekdays,
            AverageRating = stat.Count == 0 ? null : stat.Average,
            ReviewCount = stat.Count
        };
    }

    private async Task<Guid?> OwnPatientIdAsync(CancellationToken cancellationToken)
    {
        var patient = await OwnPatientAsync(cancellationToken);
        return patient?.Id;
    }

    private async Task<Patient?> OwnPatientAsync(CancellationToken cancellationToken)
    {
        if (_currentUser?.UserId is not Guid userId)
        {
            return null;
        }

        var email = await _db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.Email)
            .FirstOrDefaultAsync(cancellationToken);
        if (string.IsNullOrWhiteSpace(email))
        {
            return null;
        }

        var normalized = email.Trim().ToLowerInvariant();
        return await _db.Patients.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Email == normalized, cancellationToken);
    }

    private static DoctorReviewDto MapReview(DoctorReview review, Guid? mineId)
    {
        var patient = review.Patient;
        return new DoctorReviewDto
        {
            Id = review.Id,
            PractitionerId = review.PractitionerId,
            AuthorName = patient is null ? "Patient" : AuthorName(patient),
            IsMine = mineId.HasValue && review.PatientId == mineId.Value,
            Rating = review.Rating,
            Note = review.Note,
            CreatedAt = review.CreatedAt
        };
    }

    private static string AuthorName(Patient patient)
    {
        var initial = string.IsNullOrWhiteSpace(patient.LastName)
            ? string.Empty
            : $" {patient.LastName[0]}.";
        return $"{patient.FirstName}{initial}".Trim();
    }
}

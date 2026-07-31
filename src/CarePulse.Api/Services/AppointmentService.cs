using CarePulse.Api.Data;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Enums;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

/// <summary>
/// Appointment scheduling service with conflict-free practitioner calendar logic.
/// </summary>
public sealed class AppointmentService : IAppointmentService
{
    private static readonly AppointmentStatus[] BlockingStatuses =
    {
        AppointmentStatus.Scheduled,
        AppointmentStatus.Confirmed,
        AppointmentStatus.InProgress
    };

    private readonly ApplicationDbContext _db;
    private readonly ILogger<AppointmentService> _logger;

    public AppointmentService(ApplicationDbContext db, ILogger<AppointmentService> logger)
    {
        _db = db;
        _logger = logger;
    }

    /// <summary>
    /// Creates an appointment after verifying that the practitioner has no overlapping
    /// active appointments in the requested time window.
    /// </summary>
    public async Task<AppointmentDto> CreateAsync(
        CreateAppointmentRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.ScheduledAt < DateTime.UtcNow.AddMinutes(-1))
        {
            throw new ArgumentException("Appointments cannot be scheduled in the past.");
        }

        if (request.PatientId == request.PractitionerId)
        {
            throw new ArgumentException("Patient and practitioner must be different users.");
        }

        var patient = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == request.PatientId && u.IsActive, cancellationToken)
            ?? throw new KeyNotFoundException("Patient not found or inactive.");

        if (patient.Role != UserRole.Patient && patient.Role != UserRole.Admin)
        {
            throw new ArgumentException("PatientId must reference a user with the Patient role.");
        }

        var practitioner = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == request.PractitionerId && u.IsActive, cancellationToken)
            ?? throw new KeyNotFoundException("Practitioner not found or inactive.");

        if (practitioner.Role != UserRole.Practitioner && practitioner.Role != UserRole.Admin)
        {
            throw new ArgumentException("PractitionerId must reference a Practitioner (or Admin) user.");
        }

        var startsAt = DateTime.SpecifyKind(request.ScheduledAt, DateTimeKind.Utc);
        var endsAt = startsAt.AddMinutes(request.DurationMinutes);

        // Conflict rule: existing[start, end) overlaps requested[start, end)
        // iff existing.Start < requested.End AND existing.End > requested.Start.
        // Narrow in SQL first (max appointment length = 480 minutes), then evaluate
        // exact end times in-process for provider-agnostic translation safety.
        var candidates = await _db.Appointments
            .AsNoTracking()
            .Where(a =>
                a.PractitionerId == request.PractitionerId
                && BlockingStatuses.Contains(a.Status)
                && a.ScheduledAt < endsAt
                && a.ScheduledAt > startsAt.AddMinutes(-480))
            .Select(a => new { a.ScheduledAt, a.DurationMinutes })
            .ToListAsync(cancellationToken);

        var hasConflict = candidates.Any(a =>
            a.ScheduledAt.AddMinutes(a.DurationMinutes) > startsAt);

        if (hasConflict)
        {
            _logger.LogWarning(
                "Appointment conflict for practitioner {PractitionerId} at {StartsAt:o}",
                request.PractitionerId,
                startsAt);

            throw new InvalidOperationException(
                "The practitioner already has an appointment that overlaps the requested time window.");
        }

        var appointment = new Appointment
        {
            Id = Guid.NewGuid(),
            PatientId = request.PatientId,
            PractitionerId = request.PractitionerId,
            ScheduledAt = startsAt,
            DurationMinutes = request.DurationMinutes,
            Status = AppointmentStatus.Scheduled,
            Notes = request.Notes,
            CreatedAt = DateTime.UtcNow
        };

        _db.Appointments.Add(appointment);
        await _db.SaveChangesAsync(cancellationToken);

        _logger.LogInformation(
            "Created appointment {AppointmentId} for practitioner {PractitionerId}",
            appointment.Id,
            appointment.PractitionerId);

        return await MapToDtoAsync(appointment, cancellationToken);
    }

    public async Task<AppointmentDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var appointment = await _db.Appointments.AsNoTracking()
            .Include(a => a.Patient)
            .Include(a => a.Practitioner)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        return appointment is null ? null : MapToDto(appointment);
    }

    public async Task<IReadOnlyList<AppointmentDto>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        var appointments = await _db.Appointments.AsNoTracking()
            .Include(a => a.Patient)
            .Include(a => a.Practitioner)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(cancellationToken);

        return appointments.Select(a => MapToDto(a)).ToList();
    }

    public async Task<IReadOnlyList<AppointmentDto>> GetForPractitionerAsync(
        Guid practitionerId,
        CancellationToken cancellationToken = default)
    {
        var appointments = await _db.Appointments.AsNoTracking()
            .Include(a => a.Patient)
            .Include(a => a.Practitioner)
            .Where(a => a.PractitionerId == practitionerId)
            .OrderBy(a => a.ScheduledAt)
            .ToListAsync(cancellationToken);

        return appointments.Select(a => MapToDto(a)).ToList();
    }

    public async Task<AppointmentDto?> UpdateAsync(
        Guid id,
        UpdateAppointmentRequest request,
        CancellationToken cancellationToken = default)
    {
        var appointment = await _db.Appointments
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (appointment is null)
        {
            return null;
        }

        if (request.Status.HasValue)
        {
            appointment.Status = request.Status.Value;
        }

        if (request.Notes is not null)
        {
            appointment.Notes = request.Notes;
        }

        appointment.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);

        return await MapToDtoAsync(appointment, cancellationToken);
    }

    private async Task<AppointmentDto> MapToDtoAsync(
        Appointment appointment,
        CancellationToken cancellationToken)
    {
        var patient = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == appointment.PatientId, cancellationToken);
        var practitioner = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == appointment.PractitionerId, cancellationToken);

        return MapToDto(
            appointment,
            patient is null ? null : $"{patient.FirstName} {patient.LastName}",
            practitioner is null ? null : $"{practitioner.FirstName} {practitioner.LastName}");
    }

    private static AppointmentDto MapToDto(
        Appointment appointment,
        string? patientName = null,
        string? practitionerName = null) => new()
    {
        Id = appointment.Id,
        PatientId = appointment.PatientId,
        PractitionerId = appointment.PractitionerId,
        PatientName = patientName
            ?? (appointment.Patient is null
                ? null
                : $"{appointment.Patient.FirstName} {appointment.Patient.LastName}"),
        PractitionerName = practitionerName
            ?? (appointment.Practitioner is null
                ? null
                : $"{appointment.Practitioner.FirstName} {appointment.Practitioner.LastName}"),
        ScheduledAt = appointment.ScheduledAt,
        DurationMinutes = appointment.DurationMinutes,
        EndsAt = appointment.EndsAt,
        Status = appointment.Status.ToString(),
        Notes = appointment.Notes,
        CreatedAt = appointment.CreatedAt
    };
}

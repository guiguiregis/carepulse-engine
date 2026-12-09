using CarePulse.Api.Data;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Models.Entities;
using CarePulse.Api.Models.Enums;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

/// <summary>
/// Appointment scheduling service with conflict-free practitioner calendar logic
/// and Patient-entity linkage.
/// </summary>
public sealed class AppointmentService : IAppointmentService
{
    private static readonly AppointmentStatus[] BlockingStatuses =
    {
        AppointmentStatus.Pending,
        AppointmentStatus.Scheduled,
        AppointmentStatus.Confirmed,
        AppointmentStatus.InProgress
    };

    private static readonly AppointmentStatus[] AllowedCreateStatuses =
    {
        AppointmentStatus.Pending,
        AppointmentStatus.Scheduled,
        AppointmentStatus.Cancelled
    };

    private readonly ApplicationDbContext _db;
    private readonly ILogger<AppointmentService> _logger;
    private readonly INotificationService _notifications;
    private readonly ICurrentUserService? _currentUser;

    public AppointmentService(
        ApplicationDbContext db,
        ILogger<AppointmentService> logger,
        INotificationService notifications,
        ICurrentUserService? currentUser = null)
    {
        _db = db;
        _logger = logger;
        _notifications = notifications;
        _currentUser = currentUser;
    }

    public async Task<AppointmentDto> CreateAsync(
        CreateAppointmentDto request,
        CancellationToken cancellationToken = default)
    {
        if (request.AppointmentDate < DateTime.UtcNow.AddMinutes(-1))
        {
            throw new ArgumentException("Appointments cannot be scheduled in the past.");
        }

        if (!AllowedCreateStatuses.Contains(request.Status))
        {
            throw new ArgumentException(
                "Status must be Pending, Scheduled, or Cancelled when creating an appointment.");
        }

        var patient = await _db.Patients
            .FirstOrDefaultAsync(p => p.Id == request.PatientId, cancellationToken);

        if (patient is null)
        {
            throw new KeyNotFoundException("Patient not found.");
        }

        var practitioner = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == request.PractitionerId && u.IsActive, cancellationToken)
            ?? throw new KeyNotFoundException("Practitioner not found or inactive.");

        if (practitioner.Role != UserRole.Practitioner && practitioner.Role != UserRole.Admin)
        {
            throw new ArgumentException("PractitionerId must reference a Practitioner (or Admin) user.");
        }

        if (_currentUser?.ClinicId is Guid clinicId)
        {
            if (patient.ClinicId != clinicId)
            {
                throw new KeyNotFoundException("Patient not found.");
            }

            if (practitioner.ClinicId != clinicId)
            {
                throw new KeyNotFoundException("Practitioner not found or inactive.");
            }
        }

        var startsAt = DateTime.SpecifyKind(request.AppointmentDate, DateTimeKind.Utc);
        var endsAt = startsAt.AddMinutes(request.DurationMinutes);

        if (BlockingStatuses.Contains(request.Status))
        {
            await EnsureWithinHoursAsync(request.PractitionerId, startsAt, endsAt, cancellationToken);
            await EnsureNoOverlapAsync(
                request.PractitionerId,
                startsAt,
                endsAt,
                excludeAppointmentId: null,
                cancellationToken);
        }

        var appointment = new Appointment
        {
            Id = Guid.NewGuid(),
            ClinicId = _currentUser?.ClinicId ?? patient.ClinicId,
            PatientId = request.PatientId,
            PractitionerId = request.PractitionerId,
            ScheduledAt = startsAt,
            DurationMinutes = request.DurationMinutes,
            Status = request.Status,
            Reason = NormalizeOptional(request.Reason),
            Notes = NormalizeOptional(request.Notes),
            CreatedAt = DateTime.UtcNow
        };

        _db.Appointments.Add(appointment);
        await _db.SaveChangesAsync(cancellationToken);

        await _notifications.CreateAsync(
            request.PractitionerId,
            "Appointment scheduled",
            $"A {request.Status} appointment was booked for {startsAt:u}.",
            "Appointment",
            "/dashboard/appointments",
            cancellationToken);

        _logger.LogInformation(
            "Created appointment {AppointmentId} for patient {PatientId} / practitioner {PractitionerId}",
            appointment.Id,
            appointment.PatientId,
            appointment.PractitionerId);

        return await GetMappedByIdAsync(appointment.Id, cancellationToken)
               ?? MapToDto(appointment);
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

    public async Task<PagedResult<AppointmentDto>> GetAllAsync(
        int page = 1,
        int pageSize = 25,
        CancellationToken cancellationToken = default)
    {
        (page, pageSize) = Paging.Normalize(page, pageSize);
        var query = _db.Appointments.AsNoTracking();
        var totalCount = await query.CountAsync(cancellationToken);
        var appointments = await query
            .Include(a => a.Patient)
            .Include(a => a.Practitioner)
            .OrderByDescending(a => a.ScheduledAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return Paging.Result(appointments.Select(MapToDto).ToList(), page, pageSize, totalCount);
    }

    public async Task<IReadOnlyList<AppointmentDto>> GetForPractitionerAsync(
        Guid practitionerId,
        CancellationToken cancellationToken = default)
    {
        var appointments = await _db.Appointments.AsNoTracking()
            .Include(a => a.Patient)
            .Include(a => a.Practitioner)
            .Where(a => a.PractitionerId == practitionerId)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(cancellationToken);

        return appointments.Select(MapToDto).ToList();
    }

    public async Task<AppointmentDto?> UpdateAsync(
        Guid id,
        UpdateAppointmentDto request,
        CancellationToken cancellationToken = default)
    {
        var appointment = await _db.Appointments
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (appointment is null)
        {
            return null;
        }

        if (request.AppointmentDate.HasValue)
        {
            appointment.ScheduledAt = DateTime.SpecifyKind(
                request.AppointmentDate.Value,
                DateTimeKind.Utc);
        }

        if (request.DurationMinutes.HasValue)
        {
            appointment.DurationMinutes = request.DurationMinutes.Value;
        }

        if (request.Status.HasValue)
        {
            appointment.Status = request.Status.Value;
        }

        if (request.Reason is not null)
        {
            appointment.Reason = NormalizeOptional(request.Reason);
        }

        if (request.Notes is not null)
        {
            appointment.Notes = NormalizeOptional(request.Notes);
        }

        if (BlockingStatuses.Contains(appointment.Status))
        {
            var endsAt = appointment.ScheduledAt.AddMinutes(appointment.DurationMinutes);
            await EnsureWithinHoursAsync(
                appointment.PractitionerId,
                appointment.ScheduledAt,
                endsAt,
                cancellationToken);
            await EnsureNoOverlapAsync(
                appointment.PractitionerId,
                appointment.ScheduledAt,
                endsAt,
                excludeAppointmentId: appointment.Id,
                cancellationToken);
        }

        appointment.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);

        return await GetMappedByIdAsync(appointment.Id, cancellationToken);
    }

    public async Task<AppointmentDto?> CancelAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var appointment = await _db.Appointments
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (appointment is null)
        {
            return null;
        }

        if (appointment.Status == AppointmentStatus.Cancelled)
        {
            return await GetMappedByIdAsync(appointment.Id, cancellationToken);
        }

        appointment.Status = AppointmentStatus.Cancelled;
        appointment.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);

        await _notifications.CreateAsync(
            appointment.PractitionerId,
            "Appointment cancelled",
            $"Appointment {appointment.Id} was cancelled.",
            "Appointment",
            "/dashboard/appointments",
            cancellationToken);

        return await GetMappedByIdAsync(appointment.Id, cancellationToken);
    }

    private async Task EnsureNoOverlapAsync(
        Guid practitionerId,
        DateTime startsAt,
        DateTime endsAt,
        Guid? excludeAppointmentId,
        CancellationToken cancellationToken)
    {
        var candidatesQuery = _db.Appointments
            .AsNoTracking()
            .Where(a =>
                a.PractitionerId == practitionerId
                && BlockingStatuses.Contains(a.Status)
                && a.ScheduledAt < endsAt
                && a.ScheduledAt > startsAt.AddMinutes(-480));

        if (excludeAppointmentId.HasValue)
        {
            candidatesQuery = candidatesQuery.Where(a => a.Id != excludeAppointmentId.Value);
        }

        var candidates = await candidatesQuery
            .Select(a => new { a.ScheduledAt, a.DurationMinutes })
            .ToListAsync(cancellationToken);

        var hasConflict = candidates.Any(a =>
            a.ScheduledAt.AddMinutes(a.DurationMinutes) > startsAt);

        if (hasConflict)
        {
            _logger.LogWarning(
                "Appointment conflict for practitioner {PractitionerId} at {StartsAt:o}",
                practitionerId,
                startsAt);

            throw new InvalidOperationException(
                "The practitioner already has an appointment that overlaps the requested time window.");
        }
    }

    private async Task EnsureWithinHoursAsync(
        Guid practitionerId,
        DateTime startsAt,
        DateTime endsAt,
        CancellationToken cancellationToken)
    {
        var schedule = await _db.PractitionerSchedules.AsNoTracking()
            .FirstOrDefaultAsync(s => s.PractitionerId == practitionerId, cancellationToken);

        if (schedule is null)
        {
            return;
        }

        var startTime = TimeOnly.FromDateTime(startsAt);
        var endTime = TimeOnly.FromDateTime(endsAt);
        var allowed = schedule.Weekdays.Split(
            ',',
            StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var insideDay = allowed.Contains(startsAt.DayOfWeek.ToString(), StringComparer.OrdinalIgnoreCase);
        var sameDay = startsAt.Date == endsAt.Date;
        var insideWindow = startTime >= schedule.StartTime && endTime <= schedule.EndTime;

        if (insideDay && sameDay && insideWindow)
        {
            return;
        }

        throw new InvalidOperationException(
            "That time is outside the practitioner's office hours.");
    }

    private async Task<AppointmentDto?> GetMappedByIdAsync(
        Guid id,
        CancellationToken cancellationToken)
    {
        var appointment = await _db.Appointments.AsNoTracking()
            .Include(a => a.Patient)
            .Include(a => a.Practitioner)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        return appointment is null ? null : MapToDto(appointment);
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static AppointmentDto MapToDto(Appointment appointment)
    {
        var patient = appointment.Patient;
        var practitioner = appointment.Practitioner;

        var firstName = patient?.FirstName;
        var lastName = patient?.LastName;
        var patientName = patient is null
            ? null
            : $"{patient.FirstName} {patient.LastName}".Trim();

        return new AppointmentDto
        {
            Id = appointment.Id,
            PatientId = appointment.PatientId,
            PractitionerId = appointment.PractitionerId,
            PatientFirstName = firstName,
            PatientLastName = lastName,
            PatientEmail = patient?.Email,
            PatientName = patientName,
            PractitionerName = practitioner is null
                ? null
                : $"{practitioner.FirstName} {practitioner.LastName}".Trim(),
            AppointmentDate = appointment.ScheduledAt,
            ScheduledAt = appointment.ScheduledAt,
            DurationMinutes = appointment.DurationMinutes,
            EndsAt = appointment.EndsAt,
            Status = appointment.Status.ToString(),
            Reason = appointment.Reason,
            Notes = appointment.Notes,
            CreatedAt = appointment.CreatedAt
        };
    }
}

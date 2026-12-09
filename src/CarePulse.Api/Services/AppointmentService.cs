using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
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

        var requestedByPatient = IsPatientCaller();
        if (requestedByPatient)
        {
            var own = await RequireOwnChartAsync(cancellationToken);
            request = request with
            {
                PatientId = own.Id,
                Status = AppointmentStatus.Pending,
                Notes = null
            };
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
            requestedByPatient ? "Appointment requested" : "Appointment scheduled",
            requestedByPatient
                ? $"{patient.FirstName} {patient.LastName} requested a visit for {startsAt:u}."
                : $"A {request.Status} appointment was booked for {startsAt:u}.",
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

        if (appointment is null || !await CallerCanSeeAsync(appointment, cancellationToken))
        {
            return null;
        }

        return MapToDto(appointment);
    }

    public async Task<PagedResult<AppointmentDto>> GetAllAsync(
        int page = 1,
        int pageSize = 25,
        DateTime? from = null,
        DateTime? to = null,
        Guid? practitionerId = null,
        Guid? patientId = null,
        CancellationToken cancellationToken = default)
    {
        (page, pageSize) = Paging.Normalize(page, pageSize);
        var query = _db.Appointments.AsNoTracking();

        if (IsPatientCaller())
        {
            var email = await CallerEmailAsync(cancellationToken);
            query = query.Where(a => a.Patient != null && a.Patient.Email == email);
        }

        if (from.HasValue)
        {
            var start = DateTime.SpecifyKind(from.Value, DateTimeKind.Utc);
            query = query.Where(a => a.ScheduledAt >= start);
        }

        if (to.HasValue)
        {
            var end = DateTime.SpecifyKind(to.Value, DateTimeKind.Utc);
            query = query.Where(a => a.ScheduledAt < end);
        }

        if (practitionerId.HasValue)
        {
            query = query.Where(a => a.PractitionerId == practitionerId.Value);
        }

        if (patientId.HasValue)
        {
            query = query.Where(a => a.PatientId == patientId.Value);
        }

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

        if (appointment is null || !await CallerCanSeeAsync(appointment, cancellationToken))
        {
            return null;
        }

        if (IsPatientCaller())
        {
            request = request with
            {
                Notes = null,
                Status = request.Status == AppointmentStatus.Cancelled ? request.Status : null
            };
        }

        if (request.PractitionerId is Guid practitionerId
            && practitionerId != Guid.Empty
            && practitionerId != appointment.PractitionerId)
        {
            var practitioner = await _db.Users.AsNoTracking()
                .FirstOrDefaultAsync(u => u.Id == practitionerId && u.IsActive, cancellationToken)
                ?? throw new KeyNotFoundException("Practitioner not found or inactive.");
            if (practitioner.Role != UserRole.Practitioner && practitioner.Role != UserRole.Admin)
            {
                throw new ArgumentException("PractitionerId must reference a Practitioner (or Admin) user.");
            }

            if (_currentUser?.ClinicId is Guid clinicId && practitioner.ClinicId != clinicId)
            {
                throw new KeyNotFoundException("Practitioner not found or inactive.");
            }

            appointment.PractitionerId = practitionerId;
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

        var previousNotes = appointment.Notes;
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

        if (!IsPatientCaller()
            && !string.IsNullOrWhiteSpace(appointment.Notes)
            && !string.Equals(previousNotes, appointment.Notes, StringComparison.Ordinal))
        {
            var email = await _db.Patients.AsNoTracking()
                .Where(p => p.Id == appointment.PatientId)
                .Select(p => p.Email)
                .FirstOrDefaultAsync(cancellationToken);
            if (!string.IsNullOrWhiteSpace(email))
            {
                var accountId = await _db.Users.AsNoTracking()
                    .Where(u => u.Email == email && u.Role == UserRole.Patient)
                    .Select(u => u.Id)
                    .FirstOrDefaultAsync(cancellationToken);
                if (accountId != Guid.Empty)
                {
                    await _notifications.CreateAsync(
                        accountId,
                        "Note on your visit",
                        appointment.Notes,
                        "Appointment",
                        "/dashboard",
                        cancellationToken);
                }
            }
        }

        return await GetMappedByIdAsync(appointment.Id, cancellationToken);
    }

    public async Task<AppointmentDto?> CancelAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var appointment = await _db.Appointments
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (appointment is null || !await CallerCanSeeAsync(appointment, cancellationToken))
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

    private bool IsPatientCaller() =>
        string.Equals(_currentUser?.Role, "Patient", StringComparison.OrdinalIgnoreCase);

    private async Task<string> CallerEmailAsync(CancellationToken cancellationToken)
    {
        if (_currentUser?.UserId is Guid userId)
        {
            var email = await _db.Users.AsNoTracking()
                .Where(u => u.Id == userId)
                .Select(u => u.Email)
                .FirstOrDefaultAsync(cancellationToken);
            if (!string.IsNullOrWhiteSpace(email))
            {
                return email.Trim().ToLowerInvariant();
            }
        }

        return _currentUser?.Email?.Trim().ToLowerInvariant() ?? string.Empty;
    }

    private async Task<Patient> RequireOwnChartAsync(CancellationToken cancellationToken)
    {
        var email = await CallerEmailAsync(cancellationToken);
        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Email == email, cancellationToken);
        if (patient is not null)
        {
            return patient;
        }

        if (_currentUser?.UserId is not Guid userId)
        {
            throw new InvalidOperationException("Save your profile before requesting a visit.");
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken)
            ?? throw new InvalidOperationException("Save your profile before requesting a visit.");

        patient = new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = user.ClinicId,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Email = user.Email.Trim().ToLowerInvariant(),
            CreatedAt = DateTime.UtcNow
        };
        _db.Patients.Add(patient);
        await _db.SaveChangesAsync(cancellationToken);
        return patient;
    }

    private async Task<bool> CallerCanSeeAsync(Appointment appointment, CancellationToken cancellationToken)
    {
        if (!IsPatientCaller())
        {
            return true;
        }

        var email = await CallerEmailAsync(cancellationToken);
        if (appointment.Patient is not null)
        {
            return string.Equals(appointment.Patient.Email, email, StringComparison.OrdinalIgnoreCase);
        }

        return await _db.Patients.AnyAsync(
            p => p.Id == appointment.PatientId && p.Email == email,
            cancellationToken);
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

        var timeZoneId = await _db.Users.AsNoTracking()
            .Where(u => u.Id == practitionerId)
            .Select(u => u.Clinic!.TimeZoneId)
            .FirstOrDefaultAsync(cancellationToken);
        var localStart = ToClinicLocal(startsAt, timeZoneId);
        var localEnd = ToClinicLocal(endsAt, timeZoneId);

        var startTime = TimeOnly.FromDateTime(localStart);
        var endTime = TimeOnly.FromDateTime(localEnd);
        var allowed = schedule.Weekdays.Split(
            ',',
            StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var insideDay = allowed.Contains(localStart.DayOfWeek.ToString(), StringComparer.OrdinalIgnoreCase);
        var sameDay = localStart.Date == localEnd.Date;
        var insideWindow = startTime >= schedule.StartTime && endTime <= schedule.EndTime;

        if (insideDay && sameDay && insideWindow)
        {
            return;
        }

        throw new InvalidOperationException(
            "That time is outside the practitioner's office hours.");
    }

    private static DateTime ToClinicLocal(DateTime utc, string? timeZoneId)
    {
        var id = string.IsNullOrWhiteSpace(timeZoneId) ? "America/New_York" : timeZoneId;
        TimeZoneInfo zone;
        try
        {
            zone = TimeZoneInfo.FindSystemTimeZoneById(id);
        }
        catch (TimeZoneNotFoundException)
        {
            zone = TimeZoneInfo.Utc;
        }

        return TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), zone);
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

using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Models.Enums;

namespace CarePulse.Api.Models.Dtos;

/// <summary>
/// Request to create a conflict-checked appointment linked to a Patient record.
/// </summary>
public record CreateAppointmentDto
{
    [Required]
    public Guid PatientId { get; init; }

    [Required]
    public Guid PractitionerId { get; init; }

    /// <summary>
    /// UTC start time of the appointment (AppointmentDate).
    /// </summary>
    [Required]
    public DateTime AppointmentDate { get; init; }

    [MaxLength(500)]
    public string? Reason { get; init; }

    /// <summary>
    /// Initial status. Defaults to Pending when omitted.
    /// </summary>
    public AppointmentStatus Status { get; init; } = AppointmentStatus.Pending;

    [MaxLength(4000)]
    public string? Notes { get; init; }

    [Range(5, 480)]
    public int DurationMinutes { get; init; } = 30;
}

/// <summary>
/// Request to update appointment schedule, status, reason, or notes.
/// </summary>
public record UpdateAppointmentDto
{
    public DateTime? AppointmentDate { get; init; }

    public AppointmentStatus? Status { get; init; }

    [MaxLength(500)]
    public string? Reason { get; init; }

    [MaxLength(4000)]
    public string? Notes { get; init; }

    [Range(5, 480)]
    public int? DurationMinutes { get; init; }

    public Guid? PractitionerId { get; init; }
}

/// <summary>
/// Appointment response DTO with nested patient identity fields.
/// </summary>
public record AppointmentDto
{
    public Guid Id { get; init; }
    public Guid PatientId { get; init; }
    public Guid PractitionerId { get; init; }

    public string? PatientFirstName { get; init; }
    public string? PatientLastName { get; init; }
    public string? PatientEmail { get; init; }

    /// <summary>
    /// Convenience full name derived from patient first/last.
    /// </summary>
    public string? PatientName { get; init; }

    public string? PractitionerName { get; init; }

    /// <summary>
    /// UTC appointment start (maps from entity ScheduledAt).
    /// </summary>
    public DateTime AppointmentDate { get; init; }

    /// <summary>
    /// Alias of AppointmentDate for clients that still expect ScheduledAt.
    /// </summary>
    public DateTime ScheduledAt { get; init; }

    public int DurationMinutes { get; init; }
    public DateTime EndsAt { get; init; }
    public string Status { get; init; } = string.Empty;
    public string? Reason { get; init; }
    public string? Notes { get; init; }
    public DateTime CreatedAt { get; init; }
}

/// <summary>
/// Standard API error envelope used by the global exception middleware.
/// </summary>
public record ApiErrorResponse
{
    public string TraceId { get; init; } = string.Empty;
    public string Message { get; init; } = string.Empty;
    public string? Detail { get; init; }
    public int StatusCode { get; init; }
}

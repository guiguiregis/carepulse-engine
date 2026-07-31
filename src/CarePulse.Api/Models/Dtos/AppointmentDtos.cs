using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Models.Enums;

namespace CarePulse.Api.Models.Dtos;

/// <summary>
/// Request to create a conflict-checked appointment.
/// </summary>
public record CreateAppointmentRequest
{
    [Required]
    public Guid PatientId { get; init; }

    [Required]
    public Guid PractitionerId { get; init; }

    /// <summary>
    /// UTC start time of the appointment.
    /// </summary>
    [Required]
    public DateTime ScheduledAt { get; init; }

    [Range(5, 480)]
    public int DurationMinutes { get; init; } = 30;

    [MaxLength(4000)]
    public string? Notes { get; init; }
}

/// <summary>
/// Request to update appointment status or notes.
/// </summary>
public record UpdateAppointmentRequest
{
    public AppointmentStatus? Status { get; init; }

    [MaxLength(4000)]
    public string? Notes { get; init; }
}

/// <summary>
/// Appointment response DTO returned to API clients.
/// </summary>
public record AppointmentDto
{
    public Guid Id { get; init; }
    public Guid PatientId { get; init; }
    public Guid PractitionerId { get; init; }
    public string? PatientName { get; init; }
    public string? PractitionerName { get; init; }
    public DateTime ScheduledAt { get; init; }
    public int DurationMinutes { get; init; }
    public DateTime EndsAt { get; init; }
    public string Status { get; init; } = string.Empty;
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

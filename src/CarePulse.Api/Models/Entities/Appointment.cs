using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Enums;

namespace CarePulse.Api.Models.Entities;

/// <summary>
/// Scheduled clinical encounter between a patient and a practitioner.
/// Overlap validation is enforced in the appointment service layer.
/// </summary>
public class Appointment
{
    public Guid Id { get; set; }

    [Required]
    public Guid PatientId { get; set; }

    [Required]
    public Guid PractitionerId { get; set; }

    /// <summary>
    /// UTC start time of the appointment window.
    /// </summary>
    [Required]
    public DateTime ScheduledAt { get; set; }

    /// <summary>
    /// Duration of the appointment in minutes. Used for overlap calculations.
    /// </summary>
    [Range(5, 480)]
    public int DurationMinutes { get; set; } = 30;

    [Required]
    public AppointmentStatus Status { get; set; } = AppointmentStatus.Pending;

    /// <summary>
    /// Short clinical reason / visit purpose for the encounter.
    /// </summary>
    [MaxLength(500)]
    public string? Reason { get; set; }

    /// <summary>
    /// Clinical notes. Treated as sensitive PHI for audit purposes.
    /// </summary>
    [MaxLength(4000)]
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    [Required]
    public Guid ClinicId { get; set; }

    public Clinic? Clinic { get; set; }

    /// <summary>
    /// Clinical patient record (not a platform login user).
    /// </summary>
    public Patient? Patient { get; set; }

    /// <summary>
    /// Practitioner platform user account.
    /// </summary>
    public User? Practitioner { get; set; }

    /// <summary>
    /// Computed UTC end of the appointment window (not persisted).
    /// </summary>
    public DateTime EndsAt => ScheduledAt.AddMinutes(DurationMinutes);
}

using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// A patient's rating and note about a practitioner in the same clinic.
/// One row per patient and practitioner.
/// </summary>
public class DoctorReview
{
    public Guid Id { get; set; }

    public Guid ClinicId { get; set; }

    public Guid PractitionerId { get; set; }

    public User? Practitioner { get; set; }

    public Guid PatientId { get; set; }

    public Patient? Patient { get; set; }

    [Range(1, 5)]
    public int Rating { get; set; }

    [Required]
    [MaxLength(1000)]
    public string Note { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime? UpdatedAt { get; set; }
}

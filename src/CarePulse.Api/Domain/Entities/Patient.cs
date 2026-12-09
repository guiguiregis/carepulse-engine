using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Models.Entities;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// Clinical patient record (distinct from platform User accounts).
/// </summary>
public class Patient
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string FirstName { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string LastName { get; set; } = string.Empty;

    [Required]
    [MaxLength(256)]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    [MaxLength(32)]
    public string? PhoneNumber { get; set; }

    public DateOnly? DateOfBirth { get; set; }

    [MaxLength(8)]
    public string? BloodType { get; set; }

    [MaxLength(32)]
    public string? Sex { get; set; }

    /// <summary>
    /// Gender identity. "Specific" stores the person's own words in <see cref="GenderDetail"/>.
    /// </summary>
    [MaxLength(32)]
    public string? Gender { get; set; }

    [MaxLength(80)]
    public string? GenderDetail { get; set; }

    /// <summary>
    /// One medication name per line. Names may come from the common list or be typed in.
    /// </summary>
    [MaxLength(2000)]
    public string? Medications { get; set; }

    /// <summary>
    /// Code from <see cref="IntakeProblems"/>, including "other".
    /// </summary>
    [MaxLength(64)]
    public string? ProblemCode { get; set; }

    [MaxLength(500)]
    public string? ProblemDetail { get; set; }

    [MaxLength(500)]
    public string? Allergies { get; set; }

    [MaxLength(100)]
    public string? EmergencyContactName { get; set; }

    [MaxLength(32)]
    public string? EmergencyContactPhone { get; set; }

    public Guid? AssignedPractitionerId { get; set; }

    public User? AssignedPractitioner { get; set; }

    [MaxLength(4000)]
    public string? MedicalNotes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Required]
    public Guid ClinicId { get; set; }

    public Clinic? Clinic { get; set; }

    public ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();
}

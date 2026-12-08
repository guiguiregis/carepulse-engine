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

    [MaxLength(4000)]
    public string? MedicalNotes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Required]
    public Guid ClinicId { get; set; }

    public Clinic? Clinic { get; set; }

    public ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();
}

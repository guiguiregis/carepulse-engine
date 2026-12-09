using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Entities;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// Platform user account for CarePulse Engine (Admin, Practitioner, Patient).
/// </summary>
public class User
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(256)]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    /// <summary>
    /// BCrypt password hash. Never store plaintext passwords.
    /// </summary>
    [Required]
    [MaxLength(512)]
    public string PasswordHash { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string FirstName { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string LastName { get; set; } = string.Empty;

    [Required]
    public UserRole Role { get; set; }

    /// <summary>
    /// Clinical specialty for practitioners, from general practice to a focused field.
    /// </summary>
    [MaxLength(80)]
    public string? Specialty { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Soft-deactivation flag for retention-friendly lifecycle management.
    /// </summary>
    public bool IsActive { get; set; } = true;

    [Required]
    public Guid ClinicId { get; set; }

    public Clinic? Clinic { get; set; }

    public ICollection<Appointment> PractitionerAppointments { get; set; } = new List<Appointment>();
}

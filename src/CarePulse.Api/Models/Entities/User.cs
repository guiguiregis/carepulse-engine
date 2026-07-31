using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Models.Enums;

namespace CarePulse.Api.Models.Entities;

/// <summary>
/// Platform user account. Supports Admin, Practitioner, and Patient roles
/// for multi-tenant healthcare workflows.
/// </summary>
public class User
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(256)]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    /// <summary>
    /// ASP.NET Identity compatible password hash. Never store plaintext passwords.
    /// </summary>
    [Required]
    [MaxLength(512)]
    public string PasswordHash { get; set; } = string.Empty;

    [Required]
    public UserRole Role { get; set; }

    [Required]
    [MaxLength(100)]
    public string FirstName { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string LastName { get; set; } = string.Empty;

    /// <summary>
    /// UTC timestamp when the account was provisioned.
    /// </summary>
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Soft-delete / deactivation flag for HIPAA retention-friendly lifecycle management.
    /// </summary>
    public bool IsActive { get; set; } = true;

    // Navigation collections
    public ICollection<Appointment> PatientAppointments { get; set; } = new List<Appointment>();
    public ICollection<Appointment> PractitionerAppointments { get; set; } = new List<Appointment>();
    public ICollection<AuditLog> AuditLogs { get; set; } = new List<AuditLog>();
}

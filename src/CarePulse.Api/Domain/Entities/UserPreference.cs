using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// Per-user workspace preferences stored on the server.
/// </summary>
public class UserPreference
{
    public Guid UserId { get; set; }

    [Required]
    [MaxLength(16)]
    public string Theme { get; set; } = "system";

    [Required]
    [MaxLength(8)]
    public string Language { get; set; } = "en";

    public bool EmailAppointments { get; set; } = true;

    public bool EmailAuditAlerts { get; set; } = true;

    public int SessionTimeoutMinutes { get; set; } = 60;

    /// <summary>
    /// User acknowledgement of the audit-retention notice. Not a compliance certification.
    /// </summary>
    public bool AcknowledgeAuditRetention { get; set; }

    public User? User { get; set; }
}

using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Domain.Enums;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// In-app notification for a platform user (appointment, profile, audit alerts).
/// </summary>
public class Notification
{
    public Guid Id { get; set; }

    [Required]
    public Guid UserId { get; set; }

    [Required]
    [MaxLength(160)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [MaxLength(1000)]
    public string Message { get; set; } = string.Empty;

    /// <summary>
    /// Category: Appointment, Profile, Audit, System.
    /// </summary>
    [Required]
    [MaxLength(32)]
    public string Type { get; set; } = "System";

    public bool IsRead { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [MaxLength(256)]
    public string? Link { get; set; }

    public User? User { get; set; }
}

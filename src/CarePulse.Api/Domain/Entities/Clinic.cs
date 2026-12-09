using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// A clinic tenant. Clinical records and staff accounts are isolated by clinic.
/// </summary>
public class Clinic
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Short code used at registration (for example HARBOR). Stored uppercase.
    /// </summary>
    [Required]
    [MaxLength(32)]
    public string Code { get; set; } = string.Empty;

    /// <summary>
    /// IANA time zone used for office hours and the schedule (for example America/New_York).
    /// </summary>
    [Required]
    [MaxLength(64)]
    public string TimeZoneId { get; set; } = "America/New_York";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<User> Users { get; set; } = new List<User>();
}

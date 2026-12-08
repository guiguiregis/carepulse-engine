using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// Immutable audit trail entry for sensitive create, update, and delete actions.
/// Written automatically by the EF Core audit interceptor; never updated or deleted.
/// </summary>
public class AuditLog
{
    public Guid Id { get; set; }

    /// <summary>
    /// Authenticated actor id from JWT NameIdentifier (null for system / unauthenticated ops).
    /// </summary>
    [MaxLength(64)]
    public string? UserId { get; set; }

    /// <summary>
    /// Authenticated actor email from JWT claims when available.
    /// </summary>
    [MaxLength(256)]
    public string? UserEmail { get; set; }

    /// <summary>
    /// High-level mutation verb: CREATE, UPDATE, DELETE.
    /// </summary>
    [Required]
    [MaxLength(32)]
    public string Action { get; set; } = string.Empty;

    /// <summary>
    /// CLR entity name that was mutated (e.g. "Appointment", "Patient").
    /// </summary>
    [Required]
    [MaxLength(128)]
    public string EntityName { get; set; } = string.Empty;

    /// <summary>
    /// Primary key of the affected entity, serialized as string.
    /// </summary>
    [Required]
    [MaxLength(64)]
    public string EntityId { get; set; } = string.Empty;

    /// <summary>
    /// JSON snapshot of property values (new values on CREATE, old/new on UPDATE, old on DELETE).
    /// </summary>
    public string? Changes { get; set; }

    /// <summary>
    /// UTC timestamp of the mutation.
    /// </summary>
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Client IP address captured from the HTTP request when available.
    /// </summary>
    [MaxLength(64)]
    public string? IpAddress { get; set; }

    /// <summary>
    /// Clinic that owned the mutated record. Stored without a foreign key so history
    /// survives clinic deletion and stays immutable.
    /// </summary>
    public Guid ClinicId { get; set; }
}

using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Domain.Entities;

namespace CarePulse.Api.Models.Entities;

/// <summary>
/// Immutable audit trail entry for HIPAA/PIPEDA-style compliance.
/// Written automatically by <see cref="Data.Interceptors.AuditSaveChangesInterceptor"/>
/// on every create/update/delete of sensitive entities.
/// </summary>
public class AuditLog
{
    public Guid Id { get; set; }

    /// <summary>
    /// Acting user, when known from the HTTP / JWT context.
    /// Null for unauthenticated system operations (e.g. seed).
    /// </summary>
    public Guid? UserId { get; set; }

    /// <summary>
    /// High-level action verb: Created, Updated, Deleted.
    /// </summary>
    [Required]
    [MaxLength(64)]
    public string Action { get; set; } = string.Empty;

    /// <summary>
    /// CLR / table entity name that was mutated (e.g. "Appointment", "User").
    /// </summary>
    [Required]
    [MaxLength(128)]
    public string EntityName { get; set; } = string.Empty;

    /// <summary>
    /// Primary key of the affected entity, serialized as string for flexibility.
    /// </summary>
    [Required]
    [MaxLength(64)]
    public string EntityId { get; set; } = string.Empty;

    /// <summary>
    /// UTC timestamp of the mutation.
    /// </summary>
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Client IP address captured from the request pipeline when available.
    /// </summary>
    [MaxLength(64)]
    public string? IPAddress { get; set; }

    /// <summary>
    /// Optional JSON snapshot of changed property values (before/after).
    /// Useful for forensic review without storing full PHI dumps by default.
    /// </summary>
    public string? Changes { get; set; }

    public User? User { get; set; }
}

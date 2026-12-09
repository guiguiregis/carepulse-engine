namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// Server-side refresh token. Only the SHA-256 hash is stored.
/// A new login starts a family. Each refresh revokes the presented token and issues the next one in that family.
/// Presenting a token that was already rotated revokes the rest of the family.
/// </summary>
public class RefreshToken
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public User? User { get; set; }

    /// <summary>
    /// Shared by every token issued from one login. Reuse detection revokes this whole family.
    /// </summary>
    public Guid FamilyId { get; set; }

    public string TokenHash { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? RevokedAt { get; set; }

    public string? ReplacedByHash { get; set; }
}

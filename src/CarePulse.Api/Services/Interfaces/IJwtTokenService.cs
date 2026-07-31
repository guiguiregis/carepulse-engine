using CarePulse.Api.Models.Entities;

namespace CarePulse.Api.Services.Interfaces;

/// <summary>
/// Issues signed JWT access tokens for authenticated users.
/// </summary>
public interface IJwtTokenService
{
    /// <summary>
    /// Creates a signed JWT and returns the token string plus absolute UTC expiry.
    /// </summary>
    (string Token, DateTime ExpiresAt) GenerateToken(User user);
}

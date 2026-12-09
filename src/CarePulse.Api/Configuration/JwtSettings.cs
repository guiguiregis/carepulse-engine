namespace CarePulse.Api.Configuration;

/// <summary>
/// Strongly-typed JWT configuration bound from appsettings.json "Jwt" section.
/// </summary>
public class JwtSettings
{
    public const string SectionName = "Jwt";

    /// <summary>
    /// Symmetric signing key (HS256). Override via env var Jwt__SecretKey in production.
    /// </summary>
    public string SecretKey { get; set; } = string.Empty;

    public string Issuer { get; set; } = "CarePulse.Engine";

    public string Audience { get; set; } = "CarePulse.Clients";

    /// <summary>
    /// Access-token lifetime in minutes. Short on purpose; the refresh token renews it.
    /// </summary>
    public int ExpirationMinutes { get; set; } = 15;

    /// <summary>
    /// Refresh-token lifetime in days. Logout revokes the server row before this elapses.
    /// </summary>
    public int RefreshTokenDays { get; set; } = 14;
}

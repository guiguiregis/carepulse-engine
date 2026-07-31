namespace CarePulse.Api.Configuration;

/// <summary>
/// Strongly-typed JWT configuration bound from appsettings.json "Jwt" section.
/// </summary>
public class JwtSettings
{
    public const string SectionName = "Jwt";

    /// <summary>
    /// Symmetric signing key. MUST be overridden via environment variables in production.
    /// </summary>
    public string Secret { get; set; } = string.Empty;

    public string Issuer { get; set; } = "CarePulse.Engine";

    public string Audience { get; set; } = "CarePulse.Clients";

    /// <summary>
    /// Token lifetime in minutes.
    /// </summary>
    public int ExpirationMinutes { get; set; } = 60;
}

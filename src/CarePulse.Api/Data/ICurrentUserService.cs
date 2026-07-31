namespace CarePulse.Api.Data;

/// <summary>
/// Abstraction for resolving the authenticated actor and request metadata
/// used by the audit interceptor (avoids coupling EF to HttpContext directly).
/// </summary>
public interface ICurrentUserService
{
    Guid? UserId { get; }
    string? IpAddress { get; }
}

using System.Security.Claims;
using CarePulse.Api.Configuration;
using CarePulse.Api.Data;

namespace CarePulse.Api.Services;

/// <summary>
/// Resolves the current JWT principal and client IP from <see cref="IHttpContextAccessor"/>.
/// Consumed by the EF Core audit interceptor on every SaveChanges.
/// </summary>
public sealed class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public Guid? UserId
    {
        get
        {
            var userIdClaim = _httpContextAccessor.HttpContext?.User?
                .FindFirstValue(ClaimTypes.NameIdentifier);

            return Guid.TryParse(userIdClaim, out var userId) ? userId : null;
        }
    }

    public Guid? ClinicId
    {
        get
        {
            var claim = _httpContextAccessor.HttpContext?.User?
                .FindFirstValue(CarePulseClaims.ClinicId);

            return Guid.TryParse(claim, out var clinicId) && clinicId != Guid.Empty
                ? clinicId
                : null;
        }
    }

    public string? ClinicName =>
        _httpContextAccessor.HttpContext?.User?.FindFirstValue(CarePulseClaims.ClinicName);

    public string? Email =>
        _httpContextAccessor.HttpContext?.User?.FindFirstValue(ClaimTypes.Email);

    public string? Role =>
        _httpContextAccessor.HttpContext?.User?.FindFirstValue(ClaimTypes.Role);

    public string? IpAddress
    {
        get
        {
            var context = _httpContextAccessor.HttpContext;
            if (context is null)
            {
                return null;
            }

            // Honour reverse-proxy forwarded header when present (Docker / ingress).
            if (context.Request.Headers.TryGetValue("X-Forwarded-For", out var forwarded)
                && !string.IsNullOrWhiteSpace(forwarded))
            {
                return forwarded.ToString().Split(',')[0].Trim();
            }

            return context.Connection.RemoteIpAddress?.ToString();
        }
    }
}

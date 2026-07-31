using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

/// <summary>
/// Authentication and registration operations.
/// </summary>
public interface IAuthService
{
    Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default);

    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
}

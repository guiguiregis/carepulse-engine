using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

/// <summary>
/// Registration, credential validation, access tokens, and rotating refresh tokens.
/// </summary>
public interface IAuthService
{
    Task<AuthResponseDto> RegisterAsync(RegisterDto request, CancellationToken cancellationToken = default);

    Task<AuthResponseDto> LoginAsync(LoginDto request, CancellationToken cancellationToken = default);

    Task<AuthResponseDto> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default);

    Task LogoutAsync(string refreshToken, CancellationToken cancellationToken = default);
}

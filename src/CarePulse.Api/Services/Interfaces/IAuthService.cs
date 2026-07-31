using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

/// <summary>
/// Registration, credential validation, and JWT issuance.
/// </summary>
public interface IAuthService
{
    Task<AuthResponseDto> RegisterAsync(RegisterDto request, CancellationToken cancellationToken = default);

    Task<AuthResponseDto> LoginAsync(LoginDto request, CancellationToken cancellationToken = default);
}

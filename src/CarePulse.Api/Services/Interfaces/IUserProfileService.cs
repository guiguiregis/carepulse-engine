using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

public interface IUserProfileService
{
    Task<UserDto?> GetMeAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<UserDto?> UpdateMeAsync(
        Guid userId,
        UpdateProfileDto request,
        CancellationToken cancellationToken = default);

    Task ChangePasswordAsync(
        Guid userId,
        ChangePasswordDto request,
        CancellationToken cancellationToken = default);
}

using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

public interface IUserSettingsService
{
    Task<UserSettingsDto> GetAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<UserSettingsDto> UpdateAsync(
        Guid userId,
        UserSettingsDto request,
        CancellationToken cancellationToken = default);
}

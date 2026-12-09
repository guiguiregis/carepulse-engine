using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

public interface IPatientService
{
    Task<PagedResult<PatientDto>> GetAllAsync(
        string? search = null,
        int page = 1,
        int pageSize = 25,
        CancellationToken cancellationToken = default);

    Task<PatientDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<PatientDto> CreateAsync(CreatePatientDto request, CancellationToken cancellationToken = default);

    Task<PatientDto?> UpdateAsync(
        Guid id,
        UpdatePatientDto request,
        CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default);

    Task<PatientDto> GetMineAsync(CancellationToken cancellationToken = default);

    Task<PatientDto> UpdateMineAsync(UpdatePatientDto request, CancellationToken cancellationToken = default);
}

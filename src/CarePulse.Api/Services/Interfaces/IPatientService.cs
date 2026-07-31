using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

public interface IPatientService
{
    Task<IReadOnlyList<PatientDto>> GetAllAsync(
        string? search = null,
        CancellationToken cancellationToken = default);

    Task<PatientDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<PatientDto> CreateAsync(CreatePatientDto request, CancellationToken cancellationToken = default);

    Task<PatientDto?> UpdateAsync(
        Guid id,
        UpdatePatientDto request,
        CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}

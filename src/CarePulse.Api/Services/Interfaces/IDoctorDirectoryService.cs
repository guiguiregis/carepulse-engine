using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

public interface IDoctorDirectoryService
{
    Task<IReadOnlyList<PractitionerSummaryDto>> ListAsync(CancellationToken cancellationToken = default);

    Task<PractitionerDetailDto?> GetAsync(Guid practitionerId, CancellationToken cancellationToken = default);

    Task<DoctorReviewDto> UpsertReviewAsync(
        Guid practitionerId,
        UpsertDoctorReviewDto request,
        CancellationToken cancellationToken = default);
}

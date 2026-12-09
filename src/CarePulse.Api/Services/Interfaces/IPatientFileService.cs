using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

public interface IPatientFileService
{
    Task<IReadOnlyList<PatientFileDto>> ListAsync(Guid patientId, CancellationToken cancellationToken = default);

    Task<PatientFileDto> SaveAsync(
        Guid patientId,
        string fileName,
        string contentType,
        Stream content,
        long length,
        CancellationToken cancellationToken = default);

    Task<(Stream Stream, string ContentType, string FileName)?> OpenAsync(
        Guid patientId,
        Guid fileId,
        CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(Guid patientId, Guid fileId, CancellationToken cancellationToken = default);

    Task DeleteAllAsync(Guid patientId, CancellationToken cancellationToken = default);
}

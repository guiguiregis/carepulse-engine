using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

/// <summary>
/// Appointment scheduling operations including conflict-free booking.
/// </summary>
public interface IAppointmentService
{
    Task<AppointmentDto> CreateAsync(CreateAppointmentDto request, CancellationToken cancellationToken = default);

    Task<AppointmentDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<PagedResult<AppointmentDto>> GetAllAsync(
        int page = 1,
        int pageSize = 25,
        DateTime? from = null,
        DateTime? to = null,
        Guid? practitionerId = null,
        Guid? patientId = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AppointmentDto>> GetForPractitionerAsync(
        Guid practitionerId,
        CancellationToken cancellationToken = default);

    Task<AppointmentDto?> UpdateAsync(
        Guid id,
        UpdateAppointmentDto request,
        CancellationToken cancellationToken = default);

    Task<AppointmentDto?> CancelAsync(Guid id, CancellationToken cancellationToken = default);
}

using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

/// <summary>
/// Appointment scheduling operations including conflict-free booking.
/// </summary>
public interface IAppointmentService
{
    Task<AppointmentDto> CreateAsync(CreateAppointmentDto request, CancellationToken cancellationToken = default);

    Task<AppointmentDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AppointmentDto>> GetAllAsync(CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AppointmentDto>> GetForPractitionerAsync(
        Guid practitionerId,
        CancellationToken cancellationToken = default);

    Task<AppointmentDto?> UpdateAsync(
        Guid id,
        UpdateAppointmentDto request,
        CancellationToken cancellationToken = default);

    Task<AppointmentDto?> CancelAsync(Guid id, CancellationToken cancellationToken = default);
}

using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarePulse.Api.Controllers;

/// <summary>
/// Appointment scheduling endpoints with Patient-linked, conflict-free booking.
/// Mutations flow through EF Core SaveChanges and are captured by the audit interceptor.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize]
[Produces("application/json")]
public class AppointmentsController : ControllerBase
{
    private readonly IAppointmentService _appointmentService;

    public AppointmentsController(IAppointmentService appointmentService)
    {
        _appointmentService = appointmentService;
    }

    /// <summary>
    /// Creates an appointment after verifying the Patient exists and the practitioner has no overlap.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Admin,Practitioner,Patient")]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AppointmentDto>> Create(
        [FromBody] CreateAppointmentDto request,
        CancellationToken cancellationToken)
    {
        var appointment = await _appointmentService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = appointment.Id }, appointment);
    }

    /// <summary>
    /// Lists all appointments ordered by AppointmentDate descending.
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "Admin,Practitioner,Patient")]
    [ProducesResponseType(typeof(PagedResult<AppointmentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AppointmentDto>>> GetAll(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] Guid? practitionerId = null,
        [FromQuery] Guid? patientId = null,
        CancellationToken cancellationToken = default)
    {
        var appointments = await _appointmentService.GetAllAsync(
            page,
            pageSize,
            from,
            to,
            practitionerId,
            patientId,
            cancellationToken);
        return Ok(appointments);
    }

    /// <summary>
    /// Returns a single appointment by identifier (includes Patient details).
    /// </summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AppointmentDto>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var appointment = await _appointmentService.GetByIdAsync(id, cancellationToken);
        return appointment is null ? NotFound() : Ok(appointment);
    }

    /// <summary>
    /// Lists appointments for a practitioner, newest AppointmentDate first.
    /// </summary>
    [HttpGet("practitioner/{practitionerId:guid}")]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(IReadOnlyList<AppointmentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AppointmentDto>>> GetForPractitioner(
        Guid practitionerId,
        CancellationToken cancellationToken)
    {
        var appointments = await _appointmentService.GetForPractitionerAsync(
            practitionerId,
            cancellationToken);

        return Ok(appointments);
    }

    /// <summary>
    /// Updates appointment date, status, reason, and/or clinical notes.
    /// </summary>
    [HttpPut("{id:guid}")]
    [HttpPatch("{id:guid}")]
    [Authorize(Roles = "Admin,Practitioner,Patient")]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AppointmentDto>> Update(
        Guid id,
        [FromBody] UpdateAppointmentDto request,
        CancellationToken cancellationToken)
    {
        var appointment = await _appointmentService.UpdateAsync(id, request, cancellationToken);
        return appointment is null ? NotFound() : Ok(appointment);
    }

    /// <summary>
    /// Cancels an appointment (Status = Cancelled). Audited via SaveChanges interceptor.
    /// </summary>
    [HttpPost("{id:guid}/cancel")]
    [Authorize(Roles = "Admin,Practitioner,Patient")]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AppointmentDto>> Cancel(
        Guid id,
        CancellationToken cancellationToken)
    {
        var appointment = await _appointmentService.CancelAsync(id, cancellationToken);
        return appointment is null ? NotFound() : Ok(appointment);
    }
}

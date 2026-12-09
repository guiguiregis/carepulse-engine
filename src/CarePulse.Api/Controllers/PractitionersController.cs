using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarePulse.Api.Controllers;

/// <summary>
/// Doctor profiles in the caller's clinic, plus patient notes on those doctors.
/// </summary>
[ApiController]
[Route("api/practitioners")]
[Authorize]
[Produces("application/json")]
public class PractitionersController : ControllerBase
{
    private readonly IDoctorDirectoryService _doctors;

    public PractitionersController(IDoctorDirectoryService doctors)
    {
        _doctors = doctors;
    }

    [HttpGet]
    [Authorize(Roles = "Admin,Practitioner,Patient")]
    [ProducesResponseType(typeof(IReadOnlyList<PractitionerSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PractitionerSummaryDto>>> List(
        CancellationToken cancellationToken)
    {
        var doctors = await _doctors.ListAsync(cancellationToken);
        return Ok(doctors);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = "Admin,Practitioner,Patient")]
    [ProducesResponseType(typeof(PractitionerDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PractitionerDetailDto>> Get(
        Guid id,
        CancellationToken cancellationToken)
    {
        var doctor = await _doctors.GetAsync(id, cancellationToken);
        return doctor is null ? NotFound() : Ok(doctor);
    }

    [HttpPut("{id:guid}/review")]
    [Authorize(Roles = "Patient")]
    [ProducesResponseType(typeof(DoctorReviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<DoctorReviewDto>> UpsertReview(
        Guid id,
        [FromBody] UpsertDoctorReviewDto request,
        CancellationToken cancellationToken)
    {
        var review = await _doctors.UpsertReviewAsync(id, request, cancellationToken);
        return Ok(review);
    }
}

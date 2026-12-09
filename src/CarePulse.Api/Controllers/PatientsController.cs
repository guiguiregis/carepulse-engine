using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarePulse.Api.Controllers;

/// <summary>
/// Clinical patient records CRUD (Admin / Practitioner).
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize]
[Produces("application/json")]
public class PatientsController : ControllerBase
{
    private readonly IPatientService _patientService;
    private readonly IPatientFileService _files;

    public PatientsController(IPatientService patientService, IPatientFileService files)
    {
        _patientService = patientService;
        _files = files;
    }

    /// <summary>
    /// Returns the signed-in patient's own chart, creating one if registration did not.
    /// </summary>
    [HttpGet("me")]
    [Authorize(Roles = "Patient")]
    [ProducesResponseType(typeof(PatientDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PatientDto>> GetMine(CancellationToken cancellationToken)
    {
        var patient = await _patientService.GetMineAsync(cancellationToken);
        return Ok(patient);
    }

    /// <summary>
    /// Updates the signed-in patient's chart and keeps their login name and email in step.
    /// </summary>
    [HttpPut("me")]
    [Authorize(Roles = "Patient")]
    [ProducesResponseType(typeof(PatientDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PatientDto>> UpdateMine(
        [FromBody] UpdatePatientDto request,
        CancellationToken cancellationToken)
    {
        var patient = await _patientService.UpdateMineAsync(request, cancellationToken);
        return Ok(patient);
    }

    /// <summary>
    /// Lists patients, optionally filtered by a search term (name, email, phone).
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(PagedResult<PatientDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<PatientDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        CancellationToken cancellationToken = default)
    {
        var patients = await _patientService.GetAllAsync(search, page, pageSize, cancellationToken);
        return Ok(patients);
    }

    /// <summary>
    /// Returns a single patient by id.
    /// </summary>
    [HttpGet("{id:guid}")]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(PatientDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PatientDto>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var patient = await _patientService.GetByIdAsync(id, cancellationToken);
        return patient is null ? NotFound() : Ok(patient);
    }

    /// <summary>
    /// Creates a new patient record.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(PatientDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PatientDto>> Create(
        [FromBody] CreatePatientDto request,
        CancellationToken cancellationToken)
    {
        var patient = await _patientService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = patient.Id }, patient);
    }

    /// <summary>
    /// Updates an existing patient record.
    /// </summary>
    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(PatientDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PatientDto>> Update(
        Guid id,
        [FromBody] UpdatePatientDto request,
        CancellationToken cancellationToken)
    {
        var patient = await _patientService.UpdateAsync(id, request, cancellationToken);
        return patient is null ? NotFound() : Ok(patient);
    }

    /// <summary>
    /// Deletes a patient who has no remaining appointments.
    /// </summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var deleted = await _patientService.DeleteAsync(id, cancellationToken);
        return deleted ? NoContent() : NotFound();
    }

    [HttpGet("{id:guid}/files")]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(IReadOnlyList<PatientFileDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PatientFileDto>>> ListFiles(
        Guid id,
        CancellationToken cancellationToken)
    {
        var files = await _files.ListAsync(id, cancellationToken);
        return Ok(files);
    }

    [HttpPost("{id:guid}/files")]
    [Authorize(Roles = "Admin,Practitioner")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 10 * 1024 * 1024)]
    [ProducesResponseType(typeof(PatientFileDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<PatientFileDto>> UploadFile(
        Guid id,
        IFormFile file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new ApiErrorResponse
            {
                Message = "Choose a file to upload.",
                StatusCode = StatusCodes.Status400BadRequest
            });
        }

        await using var stream = file.OpenReadStream();
        var saved = await _files.SaveAsync(
            id,
            file.FileName,
            file.ContentType,
            stream,
            file.Length,
            cancellationToken);
        return CreatedAtAction(nameof(DownloadFile), new { id, fileId = saved.Id }, saved);
    }

    [HttpGet("{id:guid}/files/{fileId:guid}")]
    [Authorize(Roles = "Admin,Practitioner")]
    public async Task<IActionResult> DownloadFile(
        Guid id,
        Guid fileId,
        CancellationToken cancellationToken)
    {
        var opened = await _files.OpenAsync(id, fileId, cancellationToken);
        if (opened is null)
        {
            return NotFound();
        }

        return File(opened.Value.Stream, opened.Value.ContentType, opened.Value.FileName);
    }

    [HttpDelete("{id:guid}/files/{fileId:guid}")]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteFile(
        Guid id,
        Guid fileId,
        CancellationToken cancellationToken)
    {
        var deleted = await _files.DeleteAsync(id, fileId, cancellationToken);
        return deleted ? NoContent() : NotFound();
    }
}

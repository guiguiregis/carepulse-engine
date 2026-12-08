using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarePulse.Api.Controllers;

/// <summary>
/// Clinic-scoped search for patients, appointments, and audit events.
/// </summary>
[ApiController]
[Route("api/search")]
[Authorize(Roles = "Admin,Practitioner")]
[Produces("application/json")]
public class SearchController : ControllerBase
{
    private readonly ISearchService _search;

    public SearchController(ISearchService search)
    {
        _search = search;
    }

    /// <summary>
    /// Returns up to five matches per category inside the caller's clinic.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(SearchResultsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SearchResultsDto>> Search(
        [FromQuery] string? q,
        CancellationToken cancellationToken)
    {
        var results = await _search.SearchAsync(q, cancellationToken);
        return Ok(results);
    }
}

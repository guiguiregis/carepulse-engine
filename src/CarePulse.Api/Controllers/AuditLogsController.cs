using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Controllers;

/// <summary>
/// Read-only access to the compliance audit trail (Admin only).
/// </summary>
[ApiController]
[Route("api/audit-logs")]
[Authorize(Roles = "Admin")]
[Produces("application/json")]
public class AuditLogsController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public AuditLogsController(ApplicationDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Returns the most recent audit log entries (newest first).
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<AuditLog>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AuditLog>>> GetRecent(
        [FromQuery] int take = 50,
        CancellationToken cancellationToken = default)
    {
        take = Math.Clamp(take, 1, 500);

        var logs = await _db.AuditLogs.AsNoTracking()
            .OrderByDescending(a => a.Timestamp)
            .Take(take)
            .ToListAsync(cancellationToken);

        return Ok(logs);
    }
}

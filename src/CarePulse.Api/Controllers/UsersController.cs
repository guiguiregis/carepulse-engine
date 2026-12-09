using System.Security.Claims;
using CarePulse.Api.Data;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Controllers;

/// <summary>
/// Current-user profile management and directory endpoints.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize]
[Produces("application/json")]
public class UsersController : ControllerBase
{
    private readonly IUserProfileService _profileService;
    private readonly IUserSettingsService _settingsService;
    private readonly ApplicationDbContext _db;

    public UsersController(
        IUserProfileService profileService,
        IUserSettingsService settingsService,
        ApplicationDbContext db)
    {
        _profileService = profileService;
        _settingsService = settingsService;
        _db = db;
    }

    /// <summary>
    /// Returns the authenticated user's profile.
    /// </summary>
    [HttpGet("me")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UserDto>> GetMe(CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var profile = await _profileService.GetMeAsync(userId, cancellationToken);
        return profile is null ? Unauthorized() : Ok(profile);
    }

    /// <summary>
    /// Updates the authenticated user's first name, last name, and email.
    /// </summary>
    [HttpPut("me")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserDto>> UpdateMe(
        [FromBody] UpdateProfileDto request,
        CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var profile = await _profileService.UpdateMeAsync(userId, request, cancellationToken);
        return profile is null ? NotFound() : Ok(profile);
    }

    /// <summary>
    /// Changes the authenticated user's password after verifying the current password.
    /// </summary>
    [HttpPut("me/password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordDto request,
        CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        await _profileService.ChangePasswordAsync(userId, request, cancellationToken);
        return NoContent();
    }

    /// <summary>
    /// Returns the authenticated user's saved workspace settings.
    /// </summary>
    [HttpGet("me/settings")]
    [ProducesResponseType(typeof(UserSettingsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<UserSettingsDto>> GetSettings(CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var settings = await _settingsService.GetAsync(userId, cancellationToken);
        return Ok(settings);
    }

    /// <summary>
    /// Replaces the authenticated user's workspace settings.
    /// </summary>
    [HttpPut("me/settings")]
    [ProducesResponseType(typeof(UserSettingsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<UserSettingsDto>> UpdateSettings(
        [FromBody] UserSettingsDto request,
        CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var settings = await _settingsService.UpdateAsync(userId, request, cancellationToken);
        return Ok(settings);
    }

    /// <summary>
    /// Lists active users in the caller's clinic (password hashes never projected).
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(IReadOnlyList<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserDto>>> GetAll(
        CancellationToken cancellationToken)
    {
        var schedules = await _db.PractitionerSchedules.AsNoTracking()
            .ToDictionaryAsync(s => s.PractitionerId, cancellationToken);

        var users = await _db.Users.AsNoTracking()
            .Where(u => u.IsActive)
            .OrderBy(u => u.LastName)
            .ThenBy(u => u.FirstName)
            .Select(u => new UserDto
            {
                Id = u.Id,
                Email = u.Email,
                FirstName = u.FirstName,
                LastName = u.LastName,
                Role = u.Role.ToString(),
                Specialty = u.Specialty,
                CreatedAt = u.CreatedAt
            })
            .ToListAsync(cancellationToken);

        users = users
            .Select(u => schedules.TryGetValue(u.Id, out var schedule)
                ? u with
                {
                    OfficeStart = schedule.StartTime.ToString("HH:mm"),
                    OfficeEnd = schedule.EndTime.ToString("HH:mm"),
                    OfficeWeekdays = schedule.Weekdays
                }
                : u)
            .ToList();

        return Ok(users);
    }

    /// <summary>
    /// Returns a single active user by id.
    /// </summary>
    [HttpGet("{id:guid}")]
    [Authorize(Roles = "Admin,Practitioner")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserDto>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var user = await _db.Users.AsNoTracking()
            .Where(u => u.Id == id && u.IsActive)
            .Select(u => new UserDto
            {
                Id = u.Id,
                Email = u.Email,
                FirstName = u.FirstName,
                LastName = u.LastName,
                Role = u.Role.ToString(),
                Specialty = u.Specialty,
                CreatedAt = u.CreatedAt
            })
            .FirstOrDefaultAsync(cancellationToken);

        return user is null ? NotFound() : Ok(user);
    }

    private Guid RequireUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(raw, out var userId))
        {
            throw new UnauthorizedAccessException("Authenticated user id is missing from the token.");
        }

        return userId;
    }
}

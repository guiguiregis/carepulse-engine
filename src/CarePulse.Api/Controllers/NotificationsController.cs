using System.Security.Claims;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarePulse.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
[Produces("application/json")]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _notifications;

    public NotificationsController(INotificationService notifications)
    {
        _notifications = notifications;
    }

    /// <summary>
    /// Lists notifications for the authenticated user (newest first).
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<NotificationDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<NotificationDto>>> GetAll(
        CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var items = await _notifications.GetForUserAsync(userId, cancellationToken);
        return Ok(items);
    }

    /// <summary>
    /// Returns unread notification count for the header badge.
    /// </summary>
    [HttpGet("unread-count")]
    [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetUnreadCount(CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var count = await _notifications.GetUnreadCountAsync(userId, cancellationToken);
        return Ok(new { count });
    }

    /// <summary>
    /// Marks a single notification as read.
    /// </summary>
    [HttpPut("{id:guid}/read")]
    [ProducesResponseType(typeof(NotificationDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<NotificationDto>> MarkRead(
        Guid id,
        CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var item = await _notifications.MarkReadAsync(userId, id, cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }

    /// <summary>
    /// Marks all notifications as read for the current user.
    /// </summary>
    [HttpPut("read-all")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MarkAllRead(CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        await _notifications.MarkAllReadAsync(userId, cancellationToken);
        return NoContent();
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

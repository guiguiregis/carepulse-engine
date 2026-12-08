using CarePulse.Api.Data;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

public sealed class UserProfileService : IUserProfileService
{
    private readonly ApplicationDbContext _db;
    private readonly INotificationService _notifications;

    public UserProfileService(ApplicationDbContext db, INotificationService notifications)
    {
        _db = db;
        _notifications = notifications;
    }

    public async Task<UserDto?> GetMeAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken);

        return user is null ? null : Map(user);
    }

    public async Task<UserDto?> UpdateMeAsync(
        Guid userId,
        UpdateProfileDto request,
        CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(
            u => u.Id == userId && u.IsActive,
            cancellationToken);

        if (user is null)
        {
            return null;
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var emailTaken = await _db.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == email && u.Id != userId, cancellationToken);

        if (emailTaken)
        {
            throw new InvalidOperationException("An account with this email already exists.");
        }

        user.FirstName = request.FirstName.Trim();
        user.LastName = request.LastName.Trim();
        user.Email = email;

        await _db.SaveChangesAsync(cancellationToken);

        await _notifications.CreateAsync(
            userId,
            "Profile updated",
            "Your CarePulse profile details were updated successfully.",
            "Profile",
            "/dashboard/profile",
            cancellationToken);

        return Map(user);
    }

    public async Task ChangePasswordAsync(
        Guid userId,
        ChangePasswordDto request,
        CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(
            u => u.Id == userId && u.IsActive,
            cancellationToken)
            ?? throw new KeyNotFoundException("User not found.");

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
        {
            throw new ArgumentException("Current password is incorrect.");
        }

        if (string.Equals(request.CurrentPassword, request.NewPassword, StringComparison.Ordinal))
        {
            throw new ArgumentException("New password must be different from the current password.");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        await _db.SaveChangesAsync(cancellationToken);

        await _notifications.CreateAsync(
            userId,
            "Password changed",
            "Your CarePulse password was changed. If you did not do this, contact an administrator.",
            "Profile",
            "/dashboard/profile",
            cancellationToken);
    }

    private static UserDto Map(Domain.Entities.User user) => new()
    {
        Id = user.Id,
        Email = user.Email,
        FirstName = user.FirstName,
        LastName = user.LastName,
        Role = user.Role.ToString(),
        CreatedAt = user.CreatedAt
    };
}

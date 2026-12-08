using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

public sealed class UserSettingsService : IUserSettingsService
{
    private static readonly HashSet<string> Themes = new(StringComparer.OrdinalIgnoreCase)
    {
        "system", "light", "dark"
    };

    private static readonly HashSet<string> Languages = new(StringComparer.OrdinalIgnoreCase)
    {
        "en", "fr"
    };

    private readonly ApplicationDbContext _db;

    public UserSettingsService(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<UserSettingsDto> GetAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var preference = await GetOrCreateAsync(userId, cancellationToken);
        return Map(preference);
    }

    public async Task<UserSettingsDto> UpdateAsync(
        Guid userId,
        UserSettingsDto request,
        CancellationToken cancellationToken = default)
    {
        var theme = request.Theme.Trim().ToLowerInvariant();
        var language = request.Language.Trim().ToLowerInvariant();

        if (!Themes.Contains(theme))
        {
            throw new ArgumentException("Theme must be system, light, or dark.");
        }

        if (!Languages.Contains(language))
        {
            throw new ArgumentException("Language must be en or fr.");
        }

        if (request.SessionTimeoutMinutes is < 15 or > 480)
        {
            throw new ArgumentException("Session timeout must be between 15 and 480 minutes.");
        }

        var preference = await GetOrCreateAsync(userId, cancellationToken);
        preference.Theme = theme;
        preference.Language = language;
        preference.EmailAppointments = request.EmailAppointments;
        preference.EmailAuditAlerts = request.EmailAuditAlerts;
        preference.SessionTimeoutMinutes = request.SessionTimeoutMinutes;
        preference.AcknowledgeAuditRetention = request.AcknowledgeAuditRetention;

        await _db.SaveChangesAsync(cancellationToken);
        return Map(preference);
    }

    private async Task<UserPreference> GetOrCreateAsync(Guid userId, CancellationToken cancellationToken)
    {
        var preference = await _db.UserPreferences
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (preference is not null)
        {
            return preference;
        }

        var userExists = await _db.Users.AnyAsync(u => u.Id == userId, cancellationToken);
        if (!userExists)
        {
            throw new KeyNotFoundException("User not found.");
        }

        preference = new UserPreference { UserId = userId };
        _db.UserPreferences.Add(preference);
        await _db.SaveChangesAsync(cancellationToken);
        return preference;
    }

    private static UserSettingsDto Map(UserPreference preference) => new()
    {
        Theme = preference.Theme,
        Language = preference.Language,
        EmailAppointments = preference.EmailAppointments,
        EmailAuditAlerts = preference.EmailAuditAlerts,
        SessionTimeoutMinutes = preference.SessionTimeoutMinutes,
        AcknowledgeAuditRetention = preference.AcknowledgeAuditRetention
    };
}
